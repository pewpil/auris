# Auris

## Title Page

## Approval Sheet

## Acknowledgements

## Abstract

## Table of Contents

## List of Tables

## List of Figures

## 1. The Problem and Its Setting

### 1.1 Introduction

Independent mobility is the practical form of independence most often taken from a person who loses sight. The obstacle is not a general inability to move but a specific and well-documented one. The long cane, the dominant mobility tool, sweeps the ground ahead of the walker and reports contact through touch and sound, which leaves everything above the waist and beyond the cane tip unsensed. In a survey of more than 300 legally blind travelers, 13% reported head-level accidents at least monthly and 7% reported falls at least monthly ([1]). The affected population is large and growing: an estimated 43.3 million people were blind and 295 million had moderate to severe vision impairment in 2020 ([2]), and a meta-analysis of road-user outcomes in low- and middle-income countries found a 46% increase in crash risk associated with impaired central acuity ([3]), which makes vision impairment a road-safety concern in settings such as the Philippines.

Electronic travel aids were developed to close that gap, and their record is sobering. The LaserCane directed three invisible laser beams at low, chest, and head height and sounded a tone when an obstacle interrupted one ([4]), establishing that laser ranging can measure obstacle distance along defined directions. The National Research Council [5] documented why devices of that era saw poor adoption: they demanded attention, delivered information in forms users could not decode under load, and cost more than they returned. Gori et al. [6] reached a sharper conclusion, attributing repeated failures to information mappings that are unnatural to learn and adapt, and argued instead for simple, natural mappings the user can internalize.

Later systems addressed different halves of the problem. The EyeCane translates distance into an electromechanical fingertip representation and was learned quickly by blind users ([7]). Scene-reconstruction systems such as the Sound of Vision and the vOICe render a full acoustic image of the environment ([8], [9]), but they impose a cognitive load that penalizes use while moving. The NOA vest spatializes audio around the listener ([10]) without allowing the user to aim.

The gap this study addresses is therefore narrow and specific, and [§2.9](#29-synthesis-and-research-gap) states it in full: no reviewed aid renders a single-point beam hit as exact, head-relative, live-tracked spatial audio on consumer inertial and time-of-flight hardware. Auris closes that gap by treating one beam hit as one sound, placing it relative to the user's head rather than to the room, so that what the user hears is where the beam landed in their own frame of reference.

### 1.2 Statement of the Problem

Visually impaired travelers rely on tools that were designed for a world of obstacles on the ground. The long cane protects the forward ground-level sweep and nothing above it, and the accident pattern confirms the consequence: monthly head-level injuries and falls are reported by a substantial share of legally blind travelers ([1]). Existing electronic travel aids close parts of this gap but not the whole of it.

Sound placement relative to the head is solved by devices that do not let the user choose what to hear. Head-tracked binaural rendering is a validated display for navigation ([§2.4](#24-spatial-audio-and-head-tracked-binaural-rendering)), and the Sound of Vision and the vOICe use it to render entire scenes ([8], [9]). Rendering a whole scene while walking imposes a cognitive cost that discourages exactly the use the aid exists to support. Devices that let the user aim are solved without head-relative placement: the LaserCane measured range along three fixed beam directions and reported a tone and vibration per channel, independent of where the user turned ([4], [11]), and the EyeCane reports distance without placing the sound in the head frame ([7]). Devices that both spatialize and sound in the head frame either lack user-controlled pointing, as with the NOA vest ([10]), or report proximity without direction or elevation, as with the commercial ultrasonic aids evaluated by Roentgen et al. [12].

Each design lesson points the same way. The National Research Council [5] warned that information delivery which overwhelms rather than informs fails regardless of its technical sophistication, and Gori et al. [6] argued for a single natural mapping the user can internalize.

The specific problem, then: **no existing aid lets a visually impaired traveler aim a beam at an obstacle and hear, in real time and relative to their own head, exactly where it landed, including its vertical position.** This study asks whether that interaction rule can be implemented on consumer hardware and whether it helps.

### 1.3 Objectives of the Study

The general objective is to develop and evaluate Auris, an audio-only navigation aid for blind and visually impaired travelers that renders a user-aimed beam hit as head-relative spatialized sound, and to assess its effect on the obstacle-course mobility of visually impaired participants.

The specific objectives are to:

1. determine the localization accuracy of the rendered sound, defined as the angular error between the intended direction and the perceived direction, for targets at ground, waist, and head height across near, mid, and far ranges;
2. determine whether localization accuracy holds over short traverses of the course, since a head-tracked display is only useful if it stays valid while the user is moving;
3. compare obstacle-course mobility performance between sessions conducted without the aid and sessions conducted with the aid, within the same participants;
4. assess the participants' acceptance of the aid and the effort required to learn the single mapping;
5. produce a documented account of the system design and of the evidence supporting each performance claim, with the evidence class of each claim stated explicitly.

The quantitative targets for objectives one through four are set provisionally here and are revisited with calibration data before the study runs, so that this chapter can state measurable objectives without pre-judging the results. The specific thresholds are stated in [§3.1.3](#313-description-of-experiments).

### 1.4 Significance of the Study

For visually impaired travelers, the study addresses a specific and unserved moment: choosing to inspect a place before committing to it. A cane reports contact after the fact, while an aid that sounds the point the user has chosen answers a question a cane cannot, namely whether the way ahead is clear at the height the user is looking. Because the sound is placed relative to the head, it also stays meaningful as the user turns, which is what makes it usable while walking rather than only while standing.

For orientation and mobility practice, the study contributes a design argument with an evidence basis. It holds that the failure of sophisticated electronic travel aids is a mapping problem rather than a capability problem ([§2.1](#21-visual-impairment-and-safe-mobility)), and it tests the alternative by holding the information content to one point while varying the fidelity of its placement. The vertical dimension is the part with the least prior art and the clearest empirical need, since the cane protects only the ground-level sweep ([§2.1](#21-visual-impairment-and-safe-mobility)).

For the design of assistive technology, the study supplies a case in which acceptance is measured rather than assumed. Sophisticated devices have repeatedly failed to be adopted for reasons of load and learnability rather than function ([6]), so a study that reports a functional result without an acceptance result has not answered the question the field actually asks. The single-visit, within-subject design and its small-N analysis are recorded as [§2.7](#27-evaluation-methodology-for-mobility-aids) requires.

For future work, the study names an evidence gap it cannot close. The system's behaviour when the pointer marker leaves the headpiece camera's field of view, and the error distribution of the pointer-position estimate while it is unobserved, cannot be simulated or budgeted and rest on in-use observation; this is stated as a limitation rather than left implicit.

### 1.5 Scope and Limitations

The scope of this study is a single, standardized obstacle course in one room, with the layout and obstacle inventory pinned before any participant visits ([§3.1.2](#312-setting-and-participant)). Participants are actual visually impaired adults, six to eight of them, each attending one visit and completing both an aid-off and an aid-on session in a within-subject comparison. Recruitment is the study's only gate on the participant side, and the participant model is deliberately modest and defensible: adjacent to the eight-to-thirteen participant band used by recent device studies evaluated with blind users only, with the floor set at six because the paired analysis attains conventional significance from that n upward ([§2.8](#28-research-with-visually-impaired-participants)). The participant model is not to be changed to sighted participants, and this choice is a scope boundary rather than a convenience: the concept under test is a head-relative audio rendering, and the participants who must validate it are the people who will use it.

Three limits follow from that scope and are stated here because the review relies on this section for them.

The first concerns validity over movement. The rendering is head-tracked, so the localization accuracy reported for a stationary participant is a weaker claim than the accuracy a walking participant experiences. Objective two therefore tests accuracy over short traverses, and the validity of the rendering is claimed only over traverses of that length. Results from standing trials are not evidence about walking ([§2.3](#23-auditory-sensory-substitution-and-sonification)).

The second concerns generalization. A single visit per participant supports a within-subject comparison but not a claim about long-term use. Nothing here bears on retention over weeks, on training effects beyond the one visit, or on use in unfamiliar environments, and the small-N design licenses inference about these participants on this course rather than about visually impaired travelers in general ([§2.8](#28-research-with-visually-impaired-participants)).

The third concerns what the study does not evaluate. The comparison is within-subject on one course, so it cannot separate the contribution of the vertical placement from the contribution of having any electronic distance feedback at all. A conventional cane is not the control condition, and the study does not claim superiority over it. Nor does the study evaluate obstacle recognition, path planning, or any navigational task beyond direct obstacle negotiation; the system reports where the user aims and does not reconstruct the environment.

A further limitation is structural and is named here rather than deferred. The system is still under active development: the pointer and headpiece carrier board designs remain provisional, and the headpiece design records now include a provisional 96 × 48 mm two-layer carrier design for a 30-pin ESP32 DevKit V1, with schematic, PCB layout, and a two-shell casing with integral strap keepers; the carrier holds an MPU6050 (GY-521) inertial unit and an HMC5883L (GY-271) magnetometer on the ESP32's shared I²C bus and an OV9281 USB camera module mounted but electrically isolated from the ESP32, with the camera's own USB UVC cable and the ESP32 USB-UART link as two direct connections to the host and no USB hub. No headpiece board has been fabricated, no hardware bring-up has been run, and hardware behavior, casing tolerances, and strap fit and comfort remain unverified. Fixed-clock sensor-node firmware for both the headpiece and the pointer is now in the repository, compiles for the target board, and passes host-side logic and formatting checks, but both implementations remain provisional and have not been flashed or run on physical hardware, so timing, jitter, memory headroom, and sensor accuracy remain unmeasured. The pointer firmware emits its button-gated 100 Hz measurement stream over direct USB-UART, computes gyro-and-accelerometer orientation onboard, and streams raw magnetometer samples for host calibration, with no Wi-Fi or ESP-Now path. The host tracking and fusion software, including host-side magnetometer calibration and yaw anchoring, is not yet in the repository; magnetometer calibration and fusion and camera–IMU extrinsics are not yet implemented or verified, and the camera's actual UVC formats, bandwidth, frame rate, and capture latency have not been measured. The study therefore cannot yet report integrated performance measurements, and the thresholds for objectives one through four remain provisional until calibration data exist. This is a legitimate position for a thesis that documents the system design and the evidence class of each claim, but it is a live risk to the results chapter and the first thing to revisit as that work completes ([§3](#3-methodology)).

Finally, the architecture deliberately leaves the ESP32 module and variant, the USB version and connector, and the USB audio dongle part unpinned (the current pointer and headpiece board designs both use a 30-pin ESP32 DevKit V1), and the audio-interface buffer latency, typically one to three milliseconds, has not been measured. The headpiece camera's claimed 120° field of view bounds the cone in which the aid can answer, because the pointer's position is unobserved once the marker leaves the view; the camera's actual frame rate and capture latency are not yet verified on hardware. The reported ranges and part numbers of the hardware are therefore provisional ([§3.1.5](#315-details-of-the-components)).

### 1.6 Definition of Terms

The following terms are used in this thesis with the meanings given here.

**Aid-off session** — a course run by a participant using their usual mobility aid, without the Auris system, providing the baseline against which the aid-on session is compared.

**Aid-on session** — a course run by the same participant using the Auris system (headpiece, pointer, host, and headphones), with the aid reporting each aimed beam hit as a spatialized sound.

**Auris** — the navigation aid developed and evaluated in this study, comprising a headpiece worn on the head, a pointer held in the hand, and a body-carried host that drives worn headphones.

**Beam hit** — the point where the pointer's invisible infrared beam intersects a surface, and the single event the system reports.

**Egocentric** — referenced to the user's own body and head orientation rather than to a fixed frame such as the room.

**Head frame** — the coordinate system centred on the listener's head, in which yaw, pitch, and roll describe the listener's orientation and in which a sound is placed relative to where the listener faces.

**Headphones** — the worn stereo headphones driven by the host's USB audio dongle; they are the system's only sound output.

**Headpiece** — the device worn on the head, carrying a 30-pin ESP32 DevKit V1 board with an MPU6050 (GY-521) inertial measurement unit and a GY-271/HMC5883L magnetometer on a provisional carrier board in a two-shell casing with integral strap keepers, and an OV9281 global-shutter USB camera module (claimed 120° field of view) mounted on the carrier but electrically isolated from the ESP32; the camera connects directly to the host as its own USB UVC device, and the ESP32 sends sensor samples over a second direct USB link. It reports head orientation and the pointer marker's position in the camera's view to the host, it has no audio hardware, and its design records are provisional: no board has been fabricated or tested on hardware, and its magnetometer calibration and fusion are not yet implemented or verified.

**Host** — the body-carried Raspberry Pi 5 with its USB audio dongle; it runs ArUco tracking, sensor fusion, and binaural rendering, and drives the headphones.

**Localization accuracy** — the angular difference between the direction a sound was intended to convey and the direction the participant reported perceiving it.

**Obstacle course** — the standardized room route, with pinned layouts and obstacle inventory, over which both sessions are run.

**Pointer** — the handheld device of Auris, carrying a time-of-flight sensor, an inertial measurement unit, a magnetometer, and a button on an ESP32 board; it aims the beam, gates the measurement with the button, and measures the range to the point it strikes.

**Pointer marker** — the printed ArUco square of known size mounted on the pointer, whose detection by the headpiece camera gives the pointer's position relative to the head.

**Sonification** — the presentation of data as sound, here used only for the mapping of one beam hit to one spatialized sound.

**Sound placement** — the position of a rendered sound in the head frame, including its azimuth and elevation, as opposed to a fixed alarm that carries only distance.

**Spatialized sound** — audio rendered so that its apparent direction and elevation correspond to a source position in the listener's head frame.

## 2. Review of Related Literature

This chapter synthesizes the literature the study stands on. Sections 2.1 to 2.6 review the human problem, the device lineage, and the rendering and sensing technologies the prototype depends on; Sections 2.7 and 2.8 review the evaluation and participant-research methodology that shapes the study design; Section 2.9 states the research gap.

### 2.1 Visual Impairment and Safe Mobility

Visual impairment remains one of the largest unaddressed sources of disability worldwide. The Global Burden of Disease analysis estimated that 43.3 million people were blind and 295 million had moderate to severe vision impairment in 2020, with crude prevalence still rising as populations age [2]. The risk is not evenly distributed: a systematic review and meta-analysis of road-user outcomes in low- and middle-income countries found a 46% increase in crash risk associated with impaired central acuity, which makes vision impairment a traffic-safety concern in settings such as the Philippines and motivates locally relevant assistive technology [3].

Walking without sight carries direct injury risk, and the injury pattern is not uniform over the body. In a survey of more than 300 legally blind travelers, 13% reported head-level accidents at least monthly and 7% reported falls at least monthly, and the long cane, the dominant mobility tool, protects only the ground-level sweep in front of the walker while providing no protection against obstacles above the waist [1]. This head-level and above-waist gap is the sharpest empirical justification for an aid that reports obstacles at and above head height, the regime a ground-level cane cannot sense.

The historical response to this gap is a long line of electronic travel aids, and their record is sobering: technologically sophisticated devices have repeatedly failed to achieve user acceptance [6]. The failures were attributed to information mappings that are unnatural to learn and adapt, with the argument for simple, natural mappings the user can internalize [6]. The argument sets the design philosophy this study follows: one beam hit rendered as one spatialized sound, rather than a reconstructed scene.

### 2.2 Electronic Travel Aids: From the LaserCane to Smart Canes

The LaserCane is the direct technological ancestor of the present work. Benjamin et al. [4] described a cane carrying three invisible laser beams directed at low, chest, and head height, where an obstacle interrupting a beam produced an audible tone and a vibration so the user learned which channel reported the obstacle, and Benjamin and Ali [11] refined the instrument. The device established the principle that laser ranging can measure obstacle distance along defined directions, and its head-height channel is precisely the sensing role the present system's pointer performs; what changes in this thesis is what happens after the range measurement, which is no longer a fixed alarm but a sound placed relative to the user's head.

The field that grew from these beginnings was assessed honestly in a landmark report. The National Research Council [5] reviewed the electronic travel aids of its day and documented why they saw poor adoption: devices demanded attention, delivered information in forms users could not decode under load, and were costly relative to their benefit. The report framed the trade-offs between auditory and tactile feedback and between simple alerts and rich spatial maps that every later design inherits, and it remains the standard caution against information delivery that overwhelms rather than informs.

The ultrasonic lineage developed in parallel and produced the pattern every later aid follows. The Nottingham Obstacle Detector paired an ultrasonic sensor with graded auditory feedback and was carried through a formal development and evaluation cycle [13]. The GuideCane pushed the same sensing into active guidance, steering the user around obstacles instead of reporting them [14]. The contrast is instructive: active guidance devices take control decisions away from the user, while a perception aid such as the present system leaves navigation to the user and reports the obstacle's location so the user can act on it.

Comparative surveys organize the design space these devices occupy. Dakopoulos and Bourbakis [15] taxonomized wearable obstacle-detection systems by sensing modality (ultrasonic, infrared, camera, laser) against feedback modality (auditory, haptic), locating laser sensing with auditory feedback as a specific cell of that space. Maidenbaum et al. [7] showed with the EyeCane that narrow-beam infrared time-of-flight ranging rendered as tactile and auditory output is learnable quickly: blind and blindfolded-sighted participants alike completed distance-estimation tasks after under five minutes of training. Recent surveys of sensor-based assistive devices and smart canes confirm that laser and vision ranging remain active directions in the field [16]–[19].

The strongest recent evidence for the output channel comes from controlled comparison with users. Roentgen et al. [12] evaluated two commercial ultrasonic aids, the UltraCane and the Miniguide, with visually impaired participants on a standardized indoor course, measuring walking speed, percentage preferred walking speed, and mobility incidents, and their metric set defines the commercial baseline this study adopts. More recently, Pittet et al. [10] compared a camera-based vest delivering spatialized audio (NOA), an ultrasonic clip (BuzzClip), and the long cane with 13 blind participants during wayfinding, and found that participants preferred spatialized audio because it conveyed precise obstacle direction and elevation. That preference is the most current empirical endorsement of the output channel the present system uses, and the lineage review positions the present work as time-of-flight ranging plus head-tracked, spatially rendered audio: a perception aid in the taxonomy above, not a control aid.

### 2.3 Auditory Sensory Substitution and Sonification

The premise that a non-visual sense can carry spatial information normally routed through vision was established with touch. Bach-y-Rita et al. [20] demonstrated vision substitution by tactile image projection, showing that an intact sensory channel can deliver spatially organized information to a blind user. The auditory descendants of this premise are the systems reviewed here, and the present work is one of them in a deliberately reduced form.

The seminal vision-to-sound system defined what the auditory channel can carry. Meijer [9] described an invertible image-to-sound mapping for The vOICe in which a left-to-right scan becomes time, elevation becomes pitch, and brightness becomes loudness, preserving the full visual field in an auditory image. Two elements of that mapping matter directly to this study: the demonstration that pitch can carry vertical position, a cue the present design does not use because its HRTF-based binaural renderer carries elevation ([§3.1.4](#314-system-design)), and the demonstration that the auditory channel carries enough information for full scene perception, which the present design intentionally does not use in full.

Experience with such systems changes how the mapping is used. Ward and Meijer [21] reported phenomenological interviews with long-term blind users of The vOICe whose encoded sound had developed into genuine spatial experience rather than a decoded rule. The finding supports the expectation that a user can internalize a distance-to-loudness mapping as spatial intuition rather than as an arithmetic task, which is the perceptual premise of the present system's distance cue, carried by level and by the balance of direct sound to reflections.

Distance-to-sound mappings have direct precedents in navigation prototypes. Dunai et al. [22] rendered object distance and direction as short delta-sound trains over headphones, with loudness and sound parameters encoding relative distance across 5 to 15 meters. Bujacz et al. [23] mapped three-dimensional scene depth into an echo-sonification with spatialized audio and showed the encoding is learnable quickly enough to support obstacle avoidance. The full-scene approach has also been built at wearable scale and evaluated: the Sound of Vision system delivered a complete computer-vision scene as audio and haptics, and its evaluation showed that full-scene sonification is training-intensive and cognitively heavy [8]; the most recent systems continue in the same direction [24]. The contrast frames this study's choice: a single ranging point rendered as one spatialized sound keeps the information load minimal where the full-scene systems pay in training time and cognitive load.

### 2.4 Spatial Audio and Head-Tracked Binaural Rendering

Making a sound appear to the left, behind, or near the listener through headphones is a solved rendering problem whose guidance value depends on the technique. Ferrand et al. [25] evaluated head-related transfer function (HRTF) binaural filtering against stereo amplitude panning for blind navigation and found that HRTF rendering let users orient toward sound sources more precisely, for static and moving sources alike. That result is the direct empirical basis for the present system's choice of HRTF-based binaural rendering over simple panning ([§3.1.4](#314-system-design)).

Localization of rendered audio by blind listeners is established. Wersényi [26] measured how blind listeners localize virtually rendered sound sources relative to sighted listeners and found the performance comparable, which matters twice for this study: the target users are visually impaired, and the rendered cue must be localizable by them without visual correction. Mendonça [27] reviewed adaptation to altered and non-individualized head-related cues and found that localization accuracy with generic cues is initially degraded but improves reliably with training, grounding the expectation that a head-worn aid with a generic HRTF is usable after a short familiarization period, with no per-user HRTF measurement.

The generic-HRTF expectation has a precise boundary. Planinec et al. [28] compared individual and generic head-related transfer functions for dynamic sources with head tracking and found that individualized transfer functions markedly improve elevation discrimination (83.6% versus 55.1% and 44.1% for the generic conditions), while azimuth gains were modest because interaural time and level differences are robust cues. The azimuth channel, in other words, survives non-individualized rendering and the elevation channel does not; this is exactly the split the present design builds on, with azimuth robust to non-individualized rendering and elevation carried by the renderer's HRTF and pinna cues ([§3.1.4](#314-system-design)).

The architectural precedent for tying rendered audio to head pose is close to the present system. Fiannaca et al. [29] built Headlock, a head-mounted aid whose audio guidance is locked to the user's head orientation, and evaluated it with eight blind users traversing large open spaces, finding sonification and speech guidance both usable. Bujacz and Strumiłło [30] reviewed the parameter mappings used in electronic travel aids, tone height, loudness, repetition rate, and ear of presentation, supplying the vocabulary from which the present mappings (sound position to azimuth and elevation, distance to level and direct-to-reverberant balance) are drawn, with the exact distance mapping a design choice.

### 2.5 Head-Pose Sensing and Inertial Tracking

Extracting orientation from a low-cost inertial measurement unit is a solved problem with a small set of standard answers. Madgwick et al. [31] formulated a gradient-descent orientation filter that outputs a quaternion, runs at small sample rates on microcontrollers, and has become the de-facto standard for wearable orientation estimation; Mahony et al. [32] provided the theoretical foundation of the complementary-filter family on the special orthogonal group; and Valenti et al. [33] contributed an open-source quaternion filter that outperforms common implementations on public datasets. Together these works define the filter-selection space for the headpiece and pointer inertial units in this system ([§3.1.5](#315-details-of-the-components)).

Yaw accuracy is the one orientation axis that gravity alone cannot anchor, and the environment works against it. Roetenberg et al. [34] showed that heading estimates degrade near ferromagnetic materials and demonstrated magnetic-disturbance compensation reaching about 1.4 degrees of static error. A room full of tables and appliances is exactly that environment, which bounds the yaw accuracy claims of any IMU-only aid and motivates the magnetometers added to the pointer and headpiece hardware in the present design, whose calibration and fusion are not yet implemented or verified ([§3.1.5](#315-details-of-the-components)).

Inertial position is a different story. Harle [35] surveyed pedestrian inertial positioning and showed that position from double-integrated acceleration accumulates error far too quickly for absolute room-scale tracking, with foot-mounted zero-velocity-aided systems and map-fusion hybrids as the known remedies. Foxlin [36] demonstrated the remedy in practice with shoe-mounted sensors reaching meter-level accuracy, explicitly motivated by mobile three-dimensional audio applications, and the head-worn case cannot reach that standard. These results anchor the present system's scope decision: position is treated as relative and valid over short traverses, and sound placement never consumes it ([§1.5](#15-scope-and-limitations)).

Recent studies inform the embedded sensing this system relies on. Franček et al. [37] benchmarked Arduino-class, smartphone-class, and VR-class inertial units as head trackers for binaural synthesis and found all adequate for orientation, which validates the plan to drive spatialized audio from an embedded headpiece IMU. Alarifi et al. [38] surveyed ultra-wideband indoor positioning, naming navigation for visually impaired people among the applications, and Zhuang et al. [39] established camera- and photodiode-based LED localization at 0.1 to 0.35 meter class accuracy as a mature field. Both are adjacent positioning approaches outside the present design, which uses inertial orientation and a single-camera ArUco marker rather than radio ranging or LED beacons ([§3.1.5](#315-details-of-the-components)).

Localization of the pointer itself needs a marker the headpiece camera can detect cheaply and repeatedly, and the fiducial-marker literature supplies it. Garrido-Jurado et al. [40] introduced the ArUco square-marker system, showing that generated binary markers selected for low inter-marker confusion are detected robustly under occlusion and lighting variation at real-time rates on modest hardware, with full pose recovery from a single detection. Wang and Olson [41] pushed the square-tag family further with AprilTag 2, detecting reliably at lower resolutions, greater distances, and steeper viewing angles. Together they establish that a printed high-contrast square tag of known physical size yields bearing and range from one camera in a single detection step — the basis of the present system's passive pointer marker, which consumes the detected position only ([§3.1.4](#314-system-design)).

### 2.6 Time-of-Flight and Laser Ranging

Recent reviews confirm that laser and vision ranging have entered the assistive-cane mainstream. Zhang et al. [42] surveyed a decade of smart wearable mobility aids bibliometrically and identified sensory-substitution feedback as one of the field's hotspots, and Mai et al. [43] reviewed laser-sensing, vision-sensing, and laser-vision-fusion smart canes specifically, the closest survey-level context for a time-of-flight-ranging pointer. The sensing principle itself is well understood; the open question for this study is how its output is rendered, not whether it can range.

Wearable time-of-flight systems have been evaluated with the target population. Kilian et al. [44] built a time-of-flight depth-camera glove encoding the relative distance and direction of nearby objects and tested it with eight blind and six blindfolded-sighted participants against a long cane. Xu et al. [45] built a head-mounted obstacle-avoidance wearable that compensates head turns with an inertial unit so its forward-looking sensors remain aligned with the body, the inverse problem to the present system, which uses head orientation to keep the rendered sound at the world point the beam hit; the work is also a 3D-printed-housing precedent for the headpiece housing ([§3.1.5](#315-details-of-the-components)).

The exact sensor class this system targets has published performance at the distances the task requires. Juvinao et al. [46] built a low-cost smart cane carrying two VL53L0X time-of-flight sensors with graded auditory and haptic feedback, reported better than 5 centimeter detection precision within 1 meter, and validated it with visually impaired users. Point time-of-flight ranging at room scale is therefore a proven and inexpensive sensing primitive; what remains unproven, and what this study contributes, is rendering its reading as head-relative spatial audio.

### 2.7 Evaluation Methodology for Mobility Aids

The evaluation of mobility aids has a settled experimental template. Roentgen et al. [47] constructed a standardized indoor mobility course for evaluating electronic mobility aids, with defined obstacle configurations and reproducible outcome measures, and it is the direct template for the present study's room course ([§3.1.2](#312-setting-and-participant)).

Participant-model evidence frames who should be tested and what to expect. dos Santos et al. [48] compared ten visually impaired and thirty-one blindfolded sighted participants on the same cane course and found that blindfolded users walked significantly slower, which established blindfolded performance as a conservative estimate of VI performance and made the participant model a first-class design question in this field. Giudice et al. [49] showed in a complex building that sighted and blind travelers achieved functionally equivalent navigation with the same nonvisual guidance and argued that sighted controls serve as a best-case bound. The present study recruits actual VI participants, consistent with its concept ([§1.5](#15-scope-and-limitations)), so these two studies serve as the field's participant-model context against which a VI-only evaluation is read.

The strongest evaluation designs pair objective performance with subjective usability. Nair et al. [50] evaluated an indoor navigation assistant with an objective arm (walking speed, collisions, navigation errors) and a subjective arm (helpfulness, safety, ease of use) across blind and low-vision and blindfolded-sighted users, and this paired structure is the model for the present study's experiment design ([§3.1.3](#313-description-of-experiments)). Slade et al. [51] provided the modern benchmark with impaired-vision participants across indoor and outdoor tasks measuring walking speed, cost of transport, and collisions, and reported a caution this design takes seriously: audio feedback caused users to overshoot heading targets while kinesthetic cues did not. The present aid is therefore framed as a positional report rather than a steering command.

Reviews of the field's methods find the norm weaker than its best studies. Romlay et al. [52] reviewed ETA evaluation methodologies and exposed the prevalence of uncontrolled or participant-free testing, and El-taher et al. [53] systematically reviewed urban navigation systems and their evaluation criteria. Measured against those norms, a within-subject aid-off versus aid-on comparison on a standardized course with performance metrics and validated questionnaires sits at the rigorous end of the field's practice.

### 2.8 Research with Visually Impaired Participants

Studying assistive technology with few participants is an established methodology, not an improvisation. Horner et al. [54] codified single-subject research as a basis for evidence-based practice, defining its features and quality criteria, and Krasny-Pacini and Evans [55] wrote the rehabilitation field's practical guide to such designs, with worked examples across rehabilitation domains including on/off evaluations of assistive devices.

The design-quality and reporting standards for the small-N family are explicit. Kratochwill et al. [56] specified the design standards (phase length, baseline stability, minimum data points) and the visual-analysis procedure; Parker, Vannest, and Davis [57] reviewed the nine non-overlap effect-size indices used to quantify small-N intervention effects; Parker, Vannest, Davis, and Sauber [58] derived Tau-U, the index combining non-overlap with within-phase trend; and Tate et al. [59] published the SCRIBE reporting checklist for single-case studies. Together these works define what a defensible small-N or single-case evaluation must measure, analyze, and report, and they ground this study's recommendation of a longitudinal single-case extension ([§5](#5-conclusions-and-recommendations)).

Against that methodological background, the present study's participant model is deliberately modest and defensible: N = 6 to 8 actual VI participants with one visit each, adjacent to the 8-to-13 participant band recent VI-only device studies used (ten VI participants in [48], thirteen blind users in [10], and eight blind users each in [44] and [29]), with the floor set at 6 because the paired analysis attains conventional significance from that n upward. The design trades recruitment breadth for controlled within-subject comparison, and its generalization limits are stated in [§1.5](#15-scope-and-limitations).

Consent practice with VI participants has its own literature. Saleh [60] argued that consent validity does not depend on the written form and proposed recorded audio consent as the practically superior and legally equivalent record for visually impaired people. The present study's consent protocol follows that position with accessible formats (large print and screen-reader text) and a recorded-audio option ([§3.1.2](#312-setting-and-participant)).

### 2.9 Synthesis and Research Gap

Read together, the reviewed literatures show that every building block the present system needs has been demonstrated individually. Laser ranging to obstacles at head height dates to the LaserCane and is now inexpensive enough for consumer prototypes ([§2.2](#22-electronic-travel-aids-from-the-lasercane-to-smart-canes), [§2.6](#26-time-of-flight-and-laser-ranging)); spatial audio with head tracking is a validated display for navigation ([§2.4](#24-spatial-audio-and-head-tracked-binaural-rendering)); IMU orientation at embedded cost is validated ([§2.5](#25-head-pose-sensing-and-inertial-tracking)); distance-to-sound mappings are learnable ([§2.3](#23-auditory-sensory-substitution-and-sonification)); the evaluation methodology for the exact study design exists ([§2.7](#27-evaluation-methodology-for-mobility-aids)); and the small-N participant model has methodological and ethical footing ([§2.8](#28-research-with-visually-impaired-participants)).

What no reviewed system does is put these blocks together into one interaction rule. The gap is: no existing aid renders a single-point beam hit as exact, head-relative, live-tracked spatial audio on consumer IMU and time-of-flight hardware. The closest systems each stop short. The LaserCane ranged obstacles but reported fixed auditory alarms independent of head orientation [4], [11]. The vOICe and Sound of Vision render the full scene at a cognitive cost that penalizes mobility use [9], [8]. The EyeCane renders distance but without head-relative spatial placement [7]. The NOA vest renders spatialized audio but without user-controlled pointing [10]. The commercial ultrasonic aids evaluated in [12] report proximity without direction or elevation in the head frame.

Closing that gap is the contribution this study claims and tests: an egocentric, head-relative rendering of a user-aimed beam hit, computed live from the pointer's range and orientation and the head's orientation, evaluated with visually impaired participants on a standardized obstacle course. The methodology chapters specify the system ([§3](#3-methodology)) and the experiments ([§3.1.3](#313-description-of-experiments)) that operationalize this claim.

## 3. Methodology

### 3.1 Research Study

#### 3.1.1 System Overview

#### 3.1.2 Setting and Participant

#### 3.1.3 Description of Experiments

#### 3.1.4 System Design

#### 3.1.5 Details of the Components

#### 3.1.6 Block Diagrams

#### 3.1.7 System Flowcharts

#### 3.1.8 Schematic Diagrams

#### 3.1.9 Pictorial Diagrams

## 4. Results and Discussions

## 5. Conclusions and Recommendations

## References

[1] R. Manduchi and S. Kurniawan, "Mobility-related accidents experienced by people with visual impairment," *Insight: Res. Pract. Vis. Impair. Blindness*, vol. 4, no. 2, pp. 44–54, 2011.

[2] GBD 2019 Blindness and Vision Impairment Collaborators, "Trends in prevalence of blindness and distance and near vision impairment over 30 years: An analysis for the Global Burden of Disease Study," *Lancet Glob. Health*, vol. 9, no. 2, pp. e130–e143, Feb. 2021, doi: 10.1016/S2214-109X(20)30425-3.

[3] P. Piyasena, V. O. Olvera-Herrera, V. F. Chan, M. Clarke, D. M. Wright, G. MacKenzie, G. Virgili, and N. Congdon, "Vision impairment and traffic safety outcomes in low-income and middle-income countries: A systematic review and meta-analysis," *Lancet Glob. Health*, vol. 9, no. 10, pp. e1411–e1422, Oct. 2021, doi: 10.1016/S2214-109X(21)00303-X.

[4] J. M. Benjamin, N. A. Ali, and A. F. Schepis, "A laser cane for the blind," in *Proc. San Diego Medical Symposium*, San Diego, CA, USA, 1973, pp. 443–450.

[5] *Electronic Travel Aids: New Directions for Research*, Committee on Vision, National Research Council, Washington, DC, USA: National Academies Press, 1986, doi: 10.17226/1011.

[6] M. Gori, G. Cappagli, A. Tonelli, G. Baud-Bovy, and S. Finocchietti, "Devices for visually impaired people: High technological devices with low user acceptance and no adaptability for children," *Neurosci. Biobehav. Rev.*, vol. 69, pp. 79–88, Oct. 2016, doi: 10.1016/j.neubiorev.2016.06.043.

[7] S. Maidenbaum, S. Hanassy, S. Abboud, G. Buchs, D.-R. Chebat, S. Levy-Tzedek, and A. Amedi, "The 'EyeCane', a new electronic travel aid for the blind: Technology, behavior & swift learning," *Restor. Neurol. Neurosci.*, vol. 32, no. 6, pp. 813–824, 2014, doi: 10.3233/RNN-130351.

[8] S. Caraiman, A. Morar, M. Owczarek, A. Burlacu, D. Rzeszotarski, N. Botezatu, P. Herghelegiu, F. Moldoveanu, P. Strumillo, and A. Moldoveanu, "Computer vision for the visually impaired: The Sound of Vision system," in *Proc. IEEE Int. Conf. Computer Vision Workshops (ICCVW)*, Venice, Italy, 2017, pp. 1480–1489, doi: 10.1109/ICCVW.2017.175.

[9] P. B. L. Meijer, "An experimental system for auditory image representations," *IEEE Trans. Biomed. Eng.*, vol. 39, no. 2, pp. 112–121, Feb. 1992, doi: 10.1109/10.121642.

[10] C. E. Pittet, E. Villar Ortega, M. Fabien, M. T. Wallace, M. Gori, and M. M. Murray, "Efficacy of electronic travel aids for the blind and visually impaired during wayfinding," *Sci. Rep.*, vol. 16, Art. no. 6423, Jan. 2026, doi: 10.1038/s41598-026-37578-9.

[11] J. M. Benjamin and N. A. Ali, "An improved laser cane for the blind," *Proc. SPIE*, vol. 0040, 1974, doi: 10.1117/12.953809.

[12] U. R. Roentgen, G. J. Gelderblom, and L. P. de Witte, "User evaluation of two electronic mobility aids for persons who are visually impaired: A quasi-experimental study using a standardized mobility course," *Assist. Technol.*, vol. 24, no. 2, pp. 110–120, 2012, doi: 10.1080/10400435.2012.659794.

[13] A. G. Dodds, J. D. Armstrong, and C. A. Shingledecker, "The Nottingham Obstacle Detector: Development and evaluation," *J. Vis. Impair. Blindness*, vol. 75, no. 5, pp. 203–209, May 1981.

[14] J. Borenstein and I. Ulrich, "The GuideCane — A computerized travel aid for the active guidance of blind pedestrians," in *Proc. IEEE Int. Conf. Robotics and Automation (ICRA)*, Albuquerque, NM, USA, 1997, pp. 1283–1288.

[15] D. Dakopoulos and N. G. Bourbakis, "Wearable obstacle avoidance electronic travel aids for blind: A survey," *IEEE Trans. Syst., Man, Cybern. C, Appl. Rev.*, vol. 40, no. 1, pp. 25–35, Jan. 2010, doi: 10.1109/TSMCC.2009.2021255.

[16] W. Elmannai and K. Elleithy, "Sensor-based assistive devices for visually-impaired people: Current status, challenges, and future directions," *Sensors*, vol. 17, no. 3, Art. no. 565, 2017, doi: 10.3390/s17030565.

[17] B. Kuriakose, R. Shrestha, and F. E. Sandnes, "Tools and technologies for blind and visually impaired navigation support: A review," *IETE Tech. Rev.*, vol. 39, no. 1, pp. 3–18, 2022, doi: 10.1080/02564602.2020.1819893.

[18] M. D. Messaoudi, B.-A. J. Menelas, and H. Mcheick, "Review of navigation assistive tools and technologies for the visually impaired," *Sensors*, vol. 22, no. 20, Art. no. 7888, 2022, doi: 10.3390/s22207888.

[19] M. H. Abidi, A. N. Siddiquee, H. Alkhalefah, and V. Srivastava, "A comprehensive review of navigation systems for visually impaired individuals," *Heliyon*, vol. 10, no. 11, Art. no. e31825, 2024, doi: 10.1016/j.heliyon.2024.e31825.

[20] P. Bach-y-Rita, C. C. Collins, F. A. Saunders, B. White, and L. Scadden, "Vision substitution by tactile image projection," *Nature*, vol. 221, no. 5184, pp. 963–964, Mar. 1969, doi: 10.1038/221963a0.

[21] J. Ward and P. Meijer, "Visual experiences in the blind induced by an auditory sensory substitution device," *Conscious. Cogn.*, vol. 19, no. 1, pp. 492–500, Mar. 2010, doi: 10.1016/j.concog.2009.10.006.

[22] L. Dunai, G. Peris-Fajarnés, V. Santiago Praderas, B. Defez Garcia, and I. Lengua Lengua, "Real-time assistance prototype — A new navigation aid for blind people," in *Proc. IECON 2010*, Glendale, AZ, USA, 2010, pp. 1173–1178.

[23] M. Bujacz, P. Skulimowski, and P. Strumiłło, "Sonification of 3D scenes using personalized spatial audio to aid visually impaired persons," in *Proc. 17th Int. Conf. Auditory Display (ICAD)*, Budapest, Hungary, 2011.

[24] B. S. Schwartz, S. King, and T. Bell, "EchoSee: An assistive mobile application for real-time 3D environment reconstruction and sonification supporting enhanced navigation for people with vision impairments," *Bioengineering*, vol. 11, no. 8, Art. no. 831, 2024, doi: 10.3390/bioengineering11080831.

[25] S. Ferrand, F. Alouges, and M. Aussal, "HRTF and panning evaluations for binaural audio guidance," in *Proc. 23rd Int. Congress on Acoustics (ICA 2019)*, Aachen, Germany, 2019.

[26] G. Wersényi, "Virtual localization by blind persons," *J. Audio Eng. Soc.*, vol. 60, no. 7/8, pp. 579–586, Jul./Aug. 2012.

[27] C. Mendonça, "A review on auditory space adaptations to altered head-related cues," *Front. Neurosci.*, vol. 8, Art. no. 219, Jul. 2014, doi: 10.3389/fnins.2014.00219.

[28] V. Planinec, J. Reijniers, M. Horvat, H. Peremans, and K. Jambrošić, "The accuracy of dynamic sound source localization and recognition ability of individual head-related transfer functions in binaural audio systems with head tracking," *Appl. Sci.*, vol. 13, no. 9, Art. no. 5254, 2023, doi: 10.3390/app13095254.

[29] A. Fiannaca, I. Apostolopoulos, and E. Folmer, "Headlock: A wearable navigation aid that helps blind cane users traverse large open spaces," in *Proc. 16th Int. ACM SIGACCESS Conf. Computers & Accessibility (ASSETS)*, 2014, pp. 19–26, doi: 10.1145/2661334.2661453.

[30] M. Bujacz and P. Strumiłło, "Sonification: Review of auditory display solutions in electronic travel aids for the blind," *Arch. Acoust.*, vol. 41, no. 3, pp. 401–414, 2016.

[31] S. O. H. Madgwick, A. J. L. Harrison, and R. Vaidyanathan, "Estimation of IMU and MARG orientation using a gradient descent algorithm," in *Proc. IEEE Int. Conf. Rehabilitation Robotics (ICORR)*, Zurich, Switzerland, 2011, pp. 1–7, doi: 10.1109/ICORR.2011.5975346.

[32] R. Mahony, T. Hamel, and J.-M. Pflimlin, "Nonlinear complementary filters on the special orthogonal group," *IEEE Trans. Autom. Control*, vol. 53, no. 5, pp. 1203–1218, Jun. 2008, doi: 10.1109/TAC.2008.923738.

[33] R. G. Valenti, I. Dryanovski, and J. Xiao, "Keeping a good attitude: A quaternion-based orientation filter for IMUs and MARGs," *Sensors*, vol. 15, no. 8, pp. 19302–19330, 2015, doi: 10.3390/s150819302.

[34] D. Roetenberg, H. J. Luinge, C. T. M. Baten, and P. H. Veltink, "Compensation of magnetic disturbances improves inertial and magnetic sensing of human body segment orientation," *IEEE Trans. Neural Syst. Rehabil. Eng.*, vol. 13, no. 3, pp. 395–405, Sep. 2005, doi: 10.1109/TNSRE.2005.847353.

[35] R. Harle, "A survey of indoor inertial positioning systems for pedestrians," *IEEE Commun. Surveys Tuts.*, vol. 15, no. 3, pp. 1281–1293, 3rd Quart. 2013, doi: 10.1109/SURV.2012.121912.00075.

[36] E. Foxlin, "Pedestrian tracking with shoe-mounted inertial sensors," *IEEE Comput. Graph. Appl.*, vol. 25, no. 6, pp. 38–46, Nov./Dec. 2005, doi: 10.1109/MCG.2005.140.

[37] P. Franček, K. Jambrošić, M. Horvat, and V. Planinec, "The performance of inertial measurement unit sensors on various hardware platforms for binaural head-tracking applications," *Sensors*, vol. 23, no. 2, Art. no. 872, 2023, doi: 10.3390/s23020872.

[38] A. Alarifi, A. Al-Salman, M. Alsaleh, A. Alnafessah, S. Al-Hadhrami, M. A. Al-Ammar, and H. S. Al-Khalifa, "Ultra wideband indoor positioning technologies: Analysis and recent advances," *Sensors*, vol. 16, no. 5, Art. no. 707, 2016, doi: 10.3390/s16050707.

[39] Y. Zhuang, L. Hua, L. Qi, J. Yang, P. Cao, Y. Cao, Y. Wu, J. Thompson, and H. Haas, "A survey of positioning systems using visible LED lights," *IEEE Commun. Surveys Tuts.*, vol. 20, no. 3, pp. 1963–1988, 3rd Quart. 2018, doi: 10.1109/COMST.2018.2806558.

[40] S. Garrido-Jurado, R. Muñoz-Salinas, F. J. Madrid-Cuevas, and M. J. Marín-Jiménez, "Automatic generation and detection of highly reliable fiducial markers under occlusion," *Pattern Recognit.*, vol. 47, no. 6, pp. 2280–2292, Jun. 2014, doi: 10.1016/j.patcog.2014.01.005.

[41] J. Wang and E. Olson, "AprilTag 2: Efficient and robust fiducial detection," in *2016 IEEE/RSJ Int. Conf. Intelligent Robots and Systems (IROS)*, Daejeon, South Korea, Oct. 2016, pp. 4193–4198, doi: 10.1109/IROS.2016.7759617.

[42] X. Zhang, X. Huang, Y. Ding, L. Long, W. Li, and X. Xu, "Advancements in smart wearable mobility aids for visual impairments: A bibliometric narrative review," *Sensors*, vol. 24, no. 24, Art. no. 7986, 2024, doi: 10.3390/s24247986.

[43] C. Mai, D. Xie, L. Zeng, Z. Li, Z. Li, Z. Qiao, Y. Qu, G. Liu, and L. Li, "Laser sensing and vision sensing smart blind cane: A review," *Sensors*, vol. 23, no. 2, Art. no. 869, 2023, doi: 10.3390/s23020869.

[44] J. Kilian, A. Neugebauer, L. Scherffig, and S. Wahl, "The unfolding space glove: A wearable spatio-visual to haptic sensory substitution device for blind people," *Sensors*, vol. 22, no. 5, Art. no. 1859, 2022, doi: 10.3390/s22051859.

[45] P. Xu, A. Song, and K. Wang, "Intelligent head-mounted obstacle avoidance wearable for the blind and visually impaired," *Sensors*, vol. 23, no. 23, Art. no. 9598, 2023, doi: 10.3390/s23239598.

[46] S. B. Juvinao, H. J. Lopez, and C. Y. Olivares, "Smart cane with ToF-based obstacle detection and multimodal feedback for visually impaired users," in *Proc. IEEE 21st Int. Conf. Body Sensor Networks (BSN)*, Los Angeles, CA, USA, Nov. 2025, pp. 1–4, doi: 10.1109/BSN66969.2025.11337584.

[47] U. R. Roentgen, G. J. Gelderblom, and L. P. de Witte, "The development of an indoor mobility course for the evaluation of electronic mobility aids for persons who are visually impaired," *Assist. Technol.*, vol. 24, no. 3, pp. 143–154, 2012.

[48] A. D. P. dos Santos, F. O. Medola, M. J. Cinelli, A. R. Garcia Ramirez, and F. E. Sandnes, "Are electronic white canes better than traditional canes? A comparative study with blind and blindfolded participants," *Univ. Access Inf. Soc.*, vol. 20, pp. 93–103, Mar. 2021, doi: 10.1007/s10209-020-00712-z.

[49] N. A. Giudice, B. A. Guenther, T. M. Kaplan, S. M. Anderson, R. J. Knuesel, and J. F. Cioffi, "Use of an indoor navigation system by sighted and blind travelers: Performance similarities across visual status and age," *ACM Trans. Access. Comput.*, vol. 13, no. 3, Art. no. 11, Aug. 2020, doi: 10.1145/3407191.

[50] V. Nair, G. Olmschenk, W. H. Seiple, and Z. Zhu, "ASSIST: Evaluating the usability and performance of an indoor navigation assistant for blind and visually impaired people," *Assist. Technol.*, vol. 34, no. 3, pp. 289–299, 2022, doi: 10.1080/10400435.2020.1809553.

[51] P. Slade, A. Tambe, and M. J. Kochenderfer, "Multimodal sensing and intuitive steering assistance improve navigation and mobility for people with impaired vision," *Sci. Robot.*, vol. 6, no. 59, eabg6594, Oct. 2021, doi: 10.1126/scirobotics.abg6594.

[52] M. R. M. Romlay, S. F. Toha, A. M. Ibrahim, and I. Venkat, "Methodologies and evaluation of electronic travel aids for the visually impaired people: A review," *Bull. Electr. Eng. Inf.*, vol. 10, no. 3, pp. 1747–1758, 2021.

[53] F. E.-z. El-taher, A. Taha, J. Courtney, and S. McKeever, "A systematic review of urban navigation systems for visually impaired people," *Sensors*, vol. 21, no. 9, Art. no. 3103, 2021, doi: 10.3390/s21093103.

[54] R. H. Horner, E. G. Carr, J. Halle, G. McGee, S. Odom, and M. Wolery, "The use of single-subject research to identify evidence-based practice in special education," *Except. Child.*, vol. 71, no. 2, pp. 165–179, 2005, doi: 10.1177/001440290507100203.

[55] A. Krasny-Pacini and J. J. Evans, "Single-case experimental designs to assess intervention effectiveness in rehabilitation: A practical guide," *Ann. Phys. Rehabil. Med.*, vol. 61, no. 3, pp. 164–179, 2018, doi: 10.1016/j.rehab.2017.12.002.

[56] T. R. Kratochwill, J. Hitchcock, R. H. Horner, J. R. Levin, S. L. Odom, D. M. Rindskopf, and W. R. Shadish, "Single-case designs technical documentation," What Works Clearinghouse, U.S. Dept. of Education, Institute of Education Sciences, Washington, DC, USA, Ver. 1.0, Jun. 2010.

[57] R. I. Parker, K. J. Vannest, and J. L. Davis, "Effect size in single-case research: A review of nine nonoverlap techniques," *Behav. Modif.*, vol. 35, no. 4, pp. 303–322, 2011, doi: 10.1177/0145445511399147.

[58] R. I. Parker, K. J. Vannest, J. L. Davis, and S. B. Sauber, "Combining nonoverlap and trend for single-case research: Tau-U," *Behav. Ther.*, vol. 42, no. 2, pp. 284–299, 2011, doi: 10.1016/j.beth.2010.08.006.

[59] R. L. Tate, M. Perdices, U. Rosenkoetter, W. Shadish, S. Vohra, D. H. Barlow, R. Horner, A. Kazdin, T. Kratochwill, S. McDonald, M. Sampson, L. Shamseer, L. Togher, R. Albin, C. Backman, J. Douglas, J. J. Evans, D. Gast, R. Manolov, et al., "The single-case reporting guideline In BEhavioural interventions (SCRIBE) 2016 statement," *Arch. Sci. Psychol.*, vol. 4, no. 1, pp. 1–9, 2016, doi: 10.1037/arc0000026.

[60] G. M. Saleh, "Consent of the blind and visually impaired: A time to change practice," *Br. J. Ophthalmol.*, vol. 88, no. 2, pp. 310–311, Feb. 2004, doi: 10.1136/bjo.2003.025239.

## Appendices

## Curriculum Vitae
