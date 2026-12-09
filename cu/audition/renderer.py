"""Synthesise the pointer's guidance tone and send it to an audio device.

The tone is a continuous soft sine whose loudness follows the measured range and
whose stereo position follows the pointer's bearing. It runs continuously rather
than as discrete beeps because the listener is steering by ear: a tone that is
always present gives instant feedback while the pointer sweeps, whereas gated
beeps leave the user waiting for the next one to learn whether the last movement
helped. A pulsed mode is available for when a beep is explicitly wanted.

Amplitude and pan changes are ramped across each block rather than applied as
steps. A stepped gain produces a click at every update, and because updates
arrive at the pointer's ~10 Hz sample rate those clicks would be the loudest
thing in the signal.

Backends
--------
Three outputs are supported and chosen at runtime:

``sounddevice``
    Preferred. Uses PortAudio for a low-latency callback stream.
``aplay``
    Fallback needing no Python package: raw PCM piped to ALSA's ``aplay``.
``null``
    Renders and paces in real time but discards the audio. Used when no device is
    available, so the geometry can still be exercised and printed over SSH.

None of these raise when the hardware is absent; the factory degrades to
``null`` instead. A missing audio device is a normal condition on a headless
machine, not a program error.
"""

from __future__ import annotations

import math
import shutil
import subprocess
import sys
import threading
import time

import numpy as np

from .spatial import SpatialState

__all__ = [
    "ToneRenderer",
    "AudioSink",
    "NullSink",
    "PulseSink",
    "AplaySink",
    "SoundDeviceSink",
    "WavSink",
    "make_sink",
    "available_backends",
]

DEFAULT_SAMPLE_RATE = 48000
DEFAULT_BLOCK_SIZE = 512
DEFAULT_FREQUENCY_HZ = 440.0
DEFAULT_AMPLITUDE = 0.12
DEFAULT_SMOOTHING_S = 0.015


class ToneRenderer:
    """Generate a continuous stereo tone whose gain and pan track a target.

    The renderer holds a current ``(gain, pan)`` pair and ramps it towards the
    target across each generated block, so parameter updates never produce a
    discontinuity in the waveform.

    Args:
        sample_rate: Output sample rate in Hz.
        frequency_hz: Tone frequency in Hz. The default sits in the middle of
            the ear's most sensitive region, so a low amplitude is still clearly
            audible.
        amplitude: Peak amplitude as a fraction of full scale, in ``(0, 1]``.
            Kept low by design: this is a guidance cue worn against the ear, not
            a media playback level.
        smoothing_s: Ramp duration in seconds between the previous block's
            parameters and its successor's.
        pulse_hz: If positive, gate the tone at this rate to produce discrete
            beeps instead of a continuous tone. ``0`` means continuous.

    Raises:
        ValueError: If any argument is outside its permitted range.
    """

    def __init__(
        self,
        sample_rate: int = DEFAULT_SAMPLE_RATE,
        frequency_hz: float = DEFAULT_FREQUENCY_HZ,
        amplitude: float = DEFAULT_AMPLITUDE,
        smoothing_s: float = DEFAULT_SMOOTHING_S,
        pulse_hz: float = 0.0,
    ) -> None:
        if sample_rate <= 0:
            raise ValueError(f"sample_rate must be positive, got {sample_rate!r}")
        if frequency_hz <= 0 or frequency_hz >= sample_rate / 2:
            raise ValueError(
                f"frequency_hz must be in (0, {sample_rate / 2}), got {frequency_hz!r}"
            )
        if not 0.0 < amplitude <= 1.0:
            raise ValueError(f"amplitude must be in (0, 1], got {amplitude!r}")
        if smoothing_s < 0:
            raise ValueError(f"smoothing_s must be non-negative, got {smoothing_s!r}")
        if pulse_hz < 0:
            raise ValueError(f"pulse_hz must be non-negative, got {pulse_hz!r}")

        self.sample_rate = int(sample_rate)
        self.frequency_hz = float(frequency_hz)
        self.amplitude = float(amplitude)
        self.smoothing_s = float(smoothing_s)
        self.pulse_hz = float(pulse_hz)

        self._phase = 0.0
        self._pulse_phase = 0.0
        self._gain = 0.0
        self._pan = 0.0
        self._target = SpatialState(0.0, 0.0, 0.0, 0.0, None)
        self._lock = threading.Lock()

    def set_target(self, spatial: SpatialState) -> None:
        """Set the parameters the tone should move towards.

        Args:
            spatial: The new audible target. Only ``gain`` and ``pan`` are used
                for synthesis; the remaining fields travel for reporting.

        Returns:
            None. Safe to call from a different thread than :meth:`render`.
        """
        with self._lock:
            self._target = spatial

    @property
    def target(self) -> SpatialState:
        """The most recently set target.

        Returns:
            The :class:`~audition.spatial.SpatialState` most recently supplied.
        """
        with self._lock:
            return self._target

    def render(self, frames: int = DEFAULT_BLOCK_SIZE) -> np.ndarray:
        """Generate the next block of stereo audio.

        Args:
            frames: Number of sample frames to produce.

        Returns:
            A float32 array of shape ``(frames, 2)`` with left and right columns,
            each sample in ``[-1, 1]``.
        """
        with self._lock:
            target_gain = self._target.gain
            target_pan = self._target.pan

        ramp = min(1.0, (frames / self.sample_rate) / self.smoothing_s) \
            if self.smoothing_s > 0 else 1.0
        end_gain = self._gain + (target_gain - self._gain) * ramp
        end_pan = self._pan + (target_pan - self._pan) * ramp

        gains = np.linspace(self._gain, end_gain, frames, dtype=np.float32)
        pans = np.linspace(self._pan, end_pan, frames, dtype=np.float32)

        self._gain = end_gain
        self._pan = end_pan

        t = (np.arange(frames, dtype=np.float64) / self.sample_rate)
        wave = np.sin(self._phase + 2.0 * math.pi * self.frequency_hz * t)
        self._phase = (self._phase + 2.0 * math.pi * self.frequency_hz * frames
                       / self.sample_rate) % (2.0 * math.pi)

        envelope = np.full(frames, 1.0, dtype=np.float64)
        if self.pulse_hz > 0:
            pulse = 2.0 * math.pi * self.pulse_hz
            envelope = 0.5 * (1.0 - np.cos(self._pulse_phase + pulse * t))
            self._pulse_phase = (self._pulse_phase + pulse * frames
                                 / self.sample_rate) % (2.0 * math.pi)

        signal = wave * envelope * self.amplitude * gains

        angle = (pans + 1.0) * (math.pi / 4.0)
        left = signal * np.cos(angle)
        right = signal * np.sin(angle)
        return np.stack([left, right], axis=1).astype(np.float32)


class AudioSink:
    """Base class for an audio destination.

    Subclasses implement :meth:`_run`, which renders and emits blocks until
    :meth:`stop` is called. The base class owns the thread and the stop flag so
    every backend behaves identically to its caller.

    Args:
        renderer: The tone generator to pull audio from.
        block_size: Frames rendered per block.
    """

    name = "base"

    def __init__(self, renderer: ToneRenderer,
                 block_size: int = DEFAULT_BLOCK_SIZE) -> None:
        self.renderer = renderer
        self.block_size = int(block_size)
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self.frames_rendered = 0

    def start(self) -> None:
        """Start rendering in a background thread.

        Returns:
            None. The thread is a daemon so it cannot hold up interpreter exit.
        """
        if self._thread is not None:
            return
        self._thread = threading.Thread(
            target=self._loop, name=f"audio-{self.name}", daemon=True
        )
        self._thread.start()

    def stop(self) -> None:
        """Signal the thread to finish and wait briefly for it.

        Returns:
            None. Safe to call when the sink was never started.
        """
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=2.0)
            self._thread = None

    def __enter__(self) -> "AudioSink":
        """Start the sink for use in a ``with`` block.

        Returns:
            This sink.
        """
        self.start()
        return self

    def __exit__(self, *exc_info) -> None:
        """Stop the sink and release its device.

        Args:
            *exc_info: Standard exception triple, ignored.

        Returns:
            None. Exceptions propagate, since this sink adds no failure mode of
            its own worth suppressing.
        """
        self.stop()
        self.close()

    def _loop(self) -> None:
        """Render and emit blocks at real-time pace until stopped.

        Returns:
            None.
        """
        block_duration = self.block_size / self.renderer.sample_rate
        next_deadline = time.monotonic()
        while not self._stop.is_set():
            block = self.renderer.render(self.block_size)
            self._emit(block)
            self.frames_rendered += self.block_size
            next_deadline += block_duration
            # Sleep only the remaining time, so render cost does not accumulate
            # into drift; a long stall resynchronises rather than bursting.
            delay = next_deadline - time.monotonic()
            if delay > 0:
                time.sleep(delay)
            else:
                next_deadline = time.monotonic()

    def _emit(self, block: np.ndarray) -> None:
        """Hand one rendered block to the destination.

        Args:
            block: Float32 array of shape ``(frames, 2)``.

        Returns:
            None. Subclasses that need a device override this.

        Raises:
            NotImplementedError: Always, unless overridden.
        """
        raise NotImplementedError

    def close(self) -> None:
        """Release any device or file held by the sink.

        Returns:
            None. The default does nothing.
        """
        return


class NullSink(AudioSink):
    """Render audio at real-time pace and discard it.

    Used when no output device is available. The point is to keep the rest of the
    program — attitude, spatial mapping, reporting — running exactly as it would
    with hardware, so behaviour can be checked over SSH on a machine with no
    sound card.
    """

    name = "null"

    def _emit(self, block: np.ndarray) -> None:
        """Discard a block.

        Args:
            block: Unused.

        Returns:
            None.
        """
        return


class WavSink(AudioSink):
    """Write the rendered audio to a WAV file for inspection.

    This is the verification path for a machine with no audio hardware: the file
    can be played elsewhere or analysed, and it records exactly the samples the
    device would have received.

    Args:
        renderer: The tone generator.
        path: Destination file path.
        block_size: Frames rendered per block.

    Raises:
        OSError: If the file cannot be created.
    """

    name = "wav"

    def __init__(self, renderer: ToneRenderer, path: str,
                 block_size: int = DEFAULT_BLOCK_SIZE) -> None:
        super().__init__(renderer, block_size)
        self.path = path
        self._chunks: list[np.ndarray] = []

    def _emit(self, block: np.ndarray) -> None:
        """Buffer a block for writing once the sink stops.

        Args:
            block: Float32 array of shape ``(frames, 2)``.

        Returns:
            None. Buffering rather than streaming keeps the WAV header correct
            without seeking, at the cost of holding the recording in memory.
        """
        self._chunks.append(block.copy())

    def close(self) -> None:
        """Write every buffered block to the WAV file.

        Returns:
            None.

        Raises:
            OSError: If the file cannot be written.
        """
        if not self._chunks:
            return
        import wave

        audio = np.concatenate(self._chunks, axis=0)
        pcm = np.clip(audio, -1.0, 1.0)
        pcm = (pcm * 32767.0).astype("<i2")
        with wave.open(self.path, "wb") as handle:
            handle.setnchannels(2)
            handle.setsampwidth(2)
            handle.setframerate(self.renderer.sample_rate)
            handle.writeframes(pcm.tobytes())
        self._chunks = []


class PulseSink(AudioSink):
    """Stream raw PCM through the sound server using ``paplay``.

    This is the correct default on a Raspberry Pi 5, and the reason is specific:
    the board has **no analog audio jack and no ALSA default playback device**, so
    audio reaches the user only through PipeWire or PulseAudio. A direct ALSA
    client such as ``aplay`` fails with ``audio open error: Unknown error 524`` on
    such a system, while a sound-server client works and routes to whatever the
    configured sink is — a USB dongle, a Bluetooth headset, or HDMI.

    Args:
        renderer: The tone generator.
        block_size: Frames rendered per block.
        sink: PipeWire/PulseAudio sink name to play to, or ``None`` for the
            server's default sink.

    Raises:
        RuntimeError: If ``paplay`` is not installed.
        OSError: If the player cannot be started.
    """

    name = "paplay"

    def __init__(self, renderer: ToneRenderer, block_size: int = DEFAULT_BLOCK_SIZE,
                 sink: str | None = None) -> None:
        super().__init__(renderer, block_size)
        if shutil.which("paplay") is None:
            raise RuntimeError("paplay not found; install pulseaudio-utils")
        command = [
            "paplay", "--raw",
            f"--format=s16le",
            f"--rate={renderer.sample_rate}",
            "--channels=2",
        ]
        if sink:
            command.append(f"--device={sink}")
        self._process = subprocess.Popen(
            command, stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
        )

    def _emit(self, block: np.ndarray) -> None:
        """Convert a block to signed 16-bit PCM and write it to ``paplay``.

        Args:
            block: Float32 array of shape ``(frames, 2)``.

        Returns:
            None.
        """
        if self._process.stdin is None:
            return
        pcm = np.clip(block, -1.0, 1.0)
        try:
            self._process.stdin.write((pcm * 32767.0).astype("<i2").tobytes())
        except (BrokenPipeError, OSError):
            # The server or the sink went away. Stop emitting rather than raising
            # inside the audio thread, where the caller could not see it.
            self._stop.set()

    def close(self) -> None:
        """Close the ``paplay`` pipe and wait for it to exit.

        Returns:
            None.
        """
        if self._process.stdin is not None:
            try:
                self._process.stdin.close()
            except OSError:
                pass
        try:
            self._process.wait(timeout=2.0)
        except subprocess.TimeoutExpired:
            self._process.kill()


class AplaySink(AudioSink):
    """Stream raw PCM to ALSA through ``aplay``.

    Chosen as the dependency-free fallback: ``aplay`` ships with alsa-utils on
    Raspberry Pi OS, so this works without installing a Python package.

    Args:
        renderer: The tone generator.
        block_size: Frames rendered per block.
        device: ALSA device name, or ``None`` for the system default.

    Raises:
        RuntimeError: If ``aplay`` is not installed.
        OSError: If ``aplay`` cannot be started.
    """

    name = "aplay"

    def __init__(self, renderer: ToneRenderer, block_size: int = DEFAULT_BLOCK_SIZE,
                 device: str | None = None) -> None:
        super().__init__(renderer, block_size)
        if shutil.which("aplay") is None:
            raise RuntimeError("aplay not found; install alsa-utils")
        command = [
            "aplay", "-q", "-t", "raw",
            "-f", "S16_LE",
            "-r", str(renderer.sample_rate),
            "-c", "2",
        ]
        if device:
            command += ["-D", device]
        command.append("-")
        self._process = subprocess.Popen(
            command, stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
        )

    def _emit(self, block: np.ndarray) -> None:
        """Convert a block to signed 16-bit PCM and write it to ``aplay``.

        Args:
            block: Float32 array of shape ``(frames, 2)``.

        Returns:
            None.
        """
        if self._process.stdin is None:
            return
        pcm = np.clip(block, -1.0, 1.0)
        try:
            self._process.stdin.write((pcm * 32767.0).astype("<i2").tobytes())
        except (BrokenPipeError, OSError):
            # The device went away; stop emitting rather than raising inside the
            # audio thread, where it would be invisible to the caller.
            self._stop.set()

    def close(self) -> None:
        """Close the ``aplay`` pipe and wait for it to exit.

        Returns:
            None.
        """
        if self._process.stdin is not None:
            try:
                self._process.stdin.close()
            except OSError:
                pass
        try:
            self._process.wait(timeout=2.0)
        except subprocess.TimeoutExpired:
            self._process.kill()


class SoundDeviceSink(AudioSink):
    """Stream to PortAudio through the ``sounddevice`` package.

    The preferred backend where it is installed, because PortAudio handles device
    selection and buffering and gives a lower-latency stream than piping to
    ``aplay``.

    Args:
        renderer: The tone generator.
        block_size: Frames rendered per callback.
        device: Device index or name, or ``None`` for the default.

    Raises:
        RuntimeError: If ``sounddevice`` is not installed.
        OSError: If the stream cannot be opened.
    """

    name = "sounddevice"

    def __init__(self, renderer: ToneRenderer, block_size: int = DEFAULT_BLOCK_SIZE,
                 device: int | str | None = None) -> None:
        super().__init__(renderer, block_size)
        try:
            import sounddevice  # noqa: F401  (imported for availability check)
        except ImportError as exc:
            raise RuntimeError(
                "sounddevice is not installed; pip install sounddevice"
            ) from exc

        import sounddevice as sd

        self._stream = sd.OutputStream(
            samplerate=renderer.sample_rate,
            channels=2,
            dtype="float32",
            blocksize=block_size,
            device=device,
            callback=self._callback,
        )

    def _callback(self, outdata, frames, time_info, status) -> None:
        """Fill one PortAudio buffer.

        Args:
            outdata: Destination array of shape ``(frames, 2)``, written in place.
            frames: Number of frames requested.
            time_info: PortAudio timing information, unused.
            status: PortAudio status flags, unused.

        Returns:
            None. PortAudio takes the buffer by reference.
        """
        outdata[:] = self.renderer.render(frames)

    def start(self) -> None:
        """Start the PortAudio stream.

        Returns:
            None. Overridden because PortAudio owns the timing thread.
        """
        self._stream.start()

    def stop(self) -> None:
        """Stop the PortAudio stream.

        Returns:
            None.
        """
        self._stream.stop()

    def close(self) -> None:
        """Close the PortAudio stream and release the device.

        Returns:
            None.
        """
        self._stream.close()


def available_backends() -> dict[str, bool]:
    """Report which audio backends this machine can use.

    Returns:
        A mapping of backend name to availability. ``null`` and ``wav`` are always
        True; the others depend on the corresponding binary being present
        (``paplay``, ``aplay``) or the package being importable (``sounddevice``).
    """
    available = {
        "null": True,
        "wav": True,
        "paplay": shutil.which("paplay") is not None,
        "aplay": shutil.which("aplay") is not None,
    }
    try:
        import sounddevice  # noqa: F401
        available["sounddevice"] = True
    except ImportError:
        available["sounddevice"] = False
    return available


def make_sink(requested: str, renderer: ToneRenderer, *, block_size: int,
              wav_path: str | None = None,
              pulse_sink: str | None = None) -> AudioSink:
    """Construct the requested audio sink, degrading rather than failing.

    Args:
        requested: One of ``auto``, ``paplay``, ``sounddevice``, ``aplay``,
            ``null``, ``wav``.
        renderer: The tone generator to pull audio from.
        block_size: Frames per block.
        wav_path: Destination for the ``wav`` backend. Required with ``wav``.
        pulse_sink: PipeWire/PulseAudio sink name for ``paplay``, or ``None`` for
            the server default.

    Returns:
        A sink ready to start. When ``auto`` is requested and no real device can be
        opened, a :class:`NullSink` is returned and the reason is printed to
        stderr, so the rest of the program still runs.

    Raises:
        ValueError: If ``requested`` is not a known backend, or ``wav`` was
            requested without a path.
    """
    if requested == "wav":
        if not wav_path:
            raise ValueError("the wav backend requires --record PATH")
        return WavSink(renderer, wav_path, block_size)
    if requested == "null":
        return NullSink(renderer, block_size)

    builders = {
        "paplay": lambda: PulseSink(renderer, block_size, pulse_sink),
        "sounddevice": lambda: SoundDeviceSink(renderer, block_size),
        "aplay": lambda: AplaySink(renderer, block_size),
    }

    if requested in builders:
        return builders[requested]()

    if requested != "auto":
        raise ValueError(
            f"unknown audio backend {requested!r}; choose from auto, "
            f"{', '.join(builders)}, null, wav"
        )

    # auto: try the sound server first. On a Raspberry Pi 5 there is no ALSA
    # default playback device at all, so a direct ALSA client fails even though
    # the system has working audio through PipeWire to a USB dongle, Bluetooth
    # headset, or HDMI. Only if no sound server is present is raw ALSA worth
    # trying.
    usable = available_backends()
    for name in ("paplay", "sounddevice", "aplay"):
        if not usable.get(name):
            continue
        try:
            sink = builders[name]()
            print(f"audio: using {name}", file=sys.stderr)
            return sink
        except (RuntimeError, OSError) as exc:
            print(f"audio: {name} unavailable ({exc})", file=sys.stderr)

    print(
        "audio: no output device available; rendering silently. "
        "Install pulseaudio-utils (paplay) or restart the PipeWire server, "
        "or pass --record PATH to capture a WAV.",
        file=sys.stderr,
    )
    return NullSink(renderer, block_size)
