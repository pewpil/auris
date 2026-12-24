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

Independent mobility is the practical form of independence most often taken from a person who loses sight. The obstacle is not a general inability to move but a specific and well-documented one. The long cane, the dominant mobility tool, sweeps the ground ahead of the walker and reports contact through touch and sound, which leaves everything above the waist and beyond the cane tip unsensed. In a survey of more than 300 legally blind travelers, 13% reported head-level accidents at least monthly and 7% reported falls at least monthly (Manduchi & Kurniawan, 2011). The affected population is large and growing: an estimated 43.3 million people were blind and 295 million had moderate to severe vision impairment in 2020 (GBD 2019 Blindness and Vision Impairment Collaborators [GBD Collaborators], 2021), and a meta-analysis of road-user outcomes in low- and middle-income countries found a 46% increase in crash risk associated with impaired central acuity (Piyasena et al., 2021), which makes vision impairment a road-safety concern in settings such as the Philippines.

Electronic travel aids were developed to close that gap, and their record is sobering. The LaserCane directed three invisible laser beams at low, chest, and head height and sounded a tone when an obstacle interrupted one (Benjamin et al., 1973), establishing that laser ranging can measure obstacle distance along defined directions. The National Research Council (1986) documented why devices of that era saw poor adoption: they demanded attention, delivered information in forms users could not decode under load, and cost more than they returned. Gori et al. (2016) reached a sharper conclusion, attributing repeated failures to information mappings that are unnatural to learn and adapt, and argued instead for simple, natural mappings the user can internalize.

Later systems addressed different halves of the problem. The EyeCane translates distance into an electromechanical fingertip representation and was learned quickly by blind users (Maidenbaum et al., 2014). Scene-reconstruction systems such as the Sound of Vision and the vOICe render a full acoustic image of the environment (Caraiman et al., 2017; Meijer, 1992), but they impose a cognitive load that penalizes use while moving. The NOA vest spatializes audio around the listener (Pittet et al., 2026) without allowing the user to aim.

The gap this study addresses is therefore narrow and specific, and [§2.9](#29-synthesis-and-research-gap) states it in full: no reviewed aid renders a single-point beam hit as exact, head-relative, live-tracked spatial audio on consumer inertial and time-of-flight hardware. Auris closes that gap by treating one beam hit as one sound, placing it relative to the user's head rather than to the room, so that what the user hears is where the beam landed in their own frame of reference.

### 1.2 Statement of the Problem

Visually impaired travelers rely on tools that were designed for a world of obstacles on the ground. The long cane protects the forward ground-level sweep and nothing above it, and the accident pattern confirms the consequence: monthly head-level injuries and falls are reported by a substantial share of legally blind travelers (Manduchi & Kurniawan, 2011). Existing electronic travel aids close parts of this gap but not the whole of it.

Sound placement relative to the head is solved by devices that do not let the user choose what to hear. Head-tracked binaural rendering is a validated display for navigation ([§2.4](#24-spatial-audio-and-head-tracked-binaural-rendering)), and the Sound of Vision and the vOICe use it to render entire scenes (Caraiman et al., 2017; Meijer, 1992). Rendering a whole scene while walking imposes a cognitive cost that discourages exactly the use the aid exists to support. Devices that let the user aim are solved without head-relative placement: the LaserCane measured range along three fixed beam directions and reported a tone and vibration per channel, independent of where the user turned (Benjamin et al., 1973; Benjamin & Ali, 1974), and the EyeCane reports distance without placing the sound in the head frame (Maidenbaum et al., 2014). Devices that both spatialize and sound in the head frame either lack user-controlled pointing, as with the NOA vest (Pittet et al., 2026), or report proximity without direction or elevation, as with the commercial ultrasonic aids evaluated by Roentgen et al. (2012a).

Each design lesson points the same way. The National Research Council (1986) warned that information delivery which overwhelms rather than informs fails regardless of its technical sophistication, and Gori et al. (2016) argued for a single natural mapping the user can internalize.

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

For the design of assistive technology, the study supplies a case in which acceptance is measured rather than assumed. Sophisticated devices have repeatedly failed to be adopted for reasons of load and learnability rather than function (Gori et al., 2016), so a study that reports a functional result without an acceptance result has not answered the question the field actually asks. The single-visit, within-subject design and its small-N analysis are recorded as [§2.7](#27-evaluation-methodology-for-mobility-aids) requires.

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

Visual impairment remains one of the largest unaddressed sources of disability worldwide. The Global Burden of Disease analysis estimated that 43.3 million people were blind and 295 million had moderate to severe vision impairment in 2020, with crude prevalence still rising as populations age (GBD 2019 Blindness and Vision Impairment Collaborators [GBD Collaborators], 2021). The risk is not evenly distributed: a systematic review and meta-analysis of road-user outcomes in low- and middle-income countries found a 46% increase in crash risk associated with impaired central acuity, which makes vision impairment a traffic-safety concern in settings such as the Philippines and motivates locally relevant assistive technology (Piyasena et al., 2021).

Walking without sight carries direct injury risk, and the injury pattern is not uniform over the body. In a survey of more than 300 legally blind travelers, 13% reported head-level accidents at least monthly and 7% reported falls at least monthly, and the long cane, the dominant mobility tool, protects only the ground-level sweep in front of the walker while providing no protection against obstacles above the waist (Manduchi & Kurniawan, 2011). This head-level and above-waist gap is the sharpest empirical justification for an aid that reports obstacles at and above head height, the regime a ground-level cane cannot sense.

The historical response to this gap is a long line of electronic travel aids, and their record is sobering: technologically sophisticated devices have repeatedly failed to achieve user acceptance (Gori et al., 2016). Gori et al. attributed the failures to information mappings that are unnatural to learn and adapt, and argued for simple, natural mappings the user can internalize. The argument sets the design philosophy this study follows: one beam hit rendered as one spatialized sound, rather than a reconstructed scene.

### 2.2 Electronic Travel Aids: From the LaserCane to Smart Canes

The LaserCane is the direct technological ancestor of the present work. Benjamin, Ali, and Schepis (1973) described a cane carrying three invisible laser beams directed at low, chest, and head height, where an obstacle interrupting a beam produced an audible tone and a vibration so the user learned which channel reported the obstacle, and Benjamin and Ali (1974) refined the instrument. The device established the principle that laser ranging can measure obstacle distance along defined directions, and its head-height channel is precisely the sensing role the present system's pointer performs; what changes in this thesis is what happens after the range measurement, which is no longer a fixed alarm but a sound placed relative to the user's head.

The field that grew from these beginnings was assessed honestly in a landmark report. The National Research Council (1986) reviewed the electronic travel aids of its day and documented why they saw poor adoption: devices demanded attention, delivered information in forms users could not decode under load, and were costly relative to their benefit. The report framed the trade-offs between auditory and tactile feedback and between simple alerts and rich spatial maps that every later design inherits, and it remains the standard caution against information delivery that overwhelms rather than informs.

The ultrasonic lineage developed in parallel and produced the pattern every later aid follows. The Nottingham Obstacle Detector paired an ultrasonic sensor with graded auditory feedback and was carried through a formal development and evaluation cycle (Dodds et al., 1981). The GuideCane pushed the same sensing into active guidance, steering the user around obstacles instead of reporting them (Borenstein & Ulrich, 1997). The contrast is instructive: active guidance devices take control decisions away from the user, while a perception aid such as the present system leaves navigation to the user and reports the obstacle's location so the user can act on it.

Comparative surveys organize the design space these devices occupy. Dakopoulos and Bourbakis (2010) taxonomized wearable obstacle-detection systems by sensing modality (ultrasonic, infrared, camera, laser) against feedback modality (auditory, haptic), locating laser sensing with auditory feedback as a specific cell of that space. Maidenbaum et al. (2014) showed with the EyeCane that narrow-beam infrared time-of-flight ranging rendered as tactile and auditory output is learnable quickly: blind and blindfolded-sighted participants alike completed distance-estimation tasks after under five minutes of training. Recent surveys of sensor-based assistive devices and smart canes confirm that laser and vision ranging remain active directions in the field (Abidi et al., 2024; Elmannai & Elleithy, 2017; Kuriakose et al., 2022; Messaoudi et al., 2022).

The strongest recent evidence for the output channel comes from controlled comparison with users. Roentgen et al. (2012a) evaluated two commercial ultrasonic aids, the UltraCane and the Miniguide, with visually impaired participants on a standardized indoor course, measuring walking speed, percentage preferred walking speed, and mobility incidents, and their metric set defines the commercial baseline this study adopts. More recently, Pittet et al. (2026) compared a camera-based vest delivering spatialized audio (NOA), an ultrasonic clip (BuzzClip), and the long cane with 13 blind participants during wayfinding, and found that participants preferred spatialized audio because it conveyed precise obstacle direction and elevation. That preference is the most current empirical endorsement of the output channel the present system uses, and the lineage review positions the present work as time-of-flight ranging plus head-tracked, spatially rendered audio: a perception aid in the taxonomy above, not a control aid.

### 2.3 Auditory Sensory Substitution and Sonification

The premise that a non-visual sense can carry spatial information normally routed through vision was established with touch. Bach-y-Rita et al. (1969) demonstrated vision substitution by tactile image projection, showing that an intact sensory channel can deliver spatially organized information to a blind user. The auditory descendants of this premise are the systems reviewed here, and the present work is one of them in a deliberately reduced form.

The seminal vision-to-sound system defined what the auditory channel can carry. Meijer (1992) described an invertible image-to-sound mapping for The vOICe in which a left-to-right scan becomes time, elevation becomes pitch, and brightness becomes loudness, preserving the full visual field in an auditory image. Two elements of that mapping matter directly to this study: the demonstration that pitch can carry vertical position, a cue the present design does not use because its HRTF-based binaural renderer carries elevation ([§3.1.4](#314-system-design)), and the demonstration that the auditory channel carries enough information for full scene perception, which the present design intentionally does not use in full.

Experience with such systems changes how the mapping is used. Ward and Meijer (2010) reported phenomenological interviews with long-term blind users of The vOICe whose encoded sound had developed into genuine spatial experience rather than a decoded rule. The finding supports the expectation that a user can internalize a distance-to-loudness mapping as spatial intuition rather than as an arithmetic task, which is the perceptual premise of the present system's distance cue, carried by level and by the balance of direct sound to reflections.

Distance-to-sound mappings have direct precedents in navigation prototypes. Dunai et al. (2010) rendered object distance and direction as short delta-sound trains over headphones, with loudness and sound parameters encoding relative distance across 5 to 15 meters. Bujacz et al. (2011) mapped three-dimensional scene depth into an echo-sonification with spatialized audio and showed the encoding is learnable quickly enough to support obstacle avoidance. The full-scene approach has also been built at wearable scale and evaluated: the Sound of Vision system delivered a complete computer-vision scene as audio and haptics, and its evaluation showed that full-scene sonification is training-intensive and cognitively heavy (Caraiman et al., 2017); the most recent systems continue in the same direction (Schwartz et al., 2024). The contrast frames this study's choice: a single ranging point rendered as one spatialized sound keeps the information load minimal where the full-scene systems pay in training time and cognitive load.

### 2.4 Spatial Audio and Head-Tracked Binaural Rendering

Making a sound appear to the left, behind, or near the listener through headphones is a solved rendering problem whose guidance value depends on the technique. Ferrand et al. (2019) evaluated head-related transfer function (HRTF) binaural filtering against stereo amplitude panning for blind navigation and found that HRTF rendering let users orient toward sound sources more precisely, for static and moving sources alike. That result is the direct empirical basis for the present system's choice of HRTF-based binaural rendering over simple panning ([§3.1.4](#314-system-design)).

Localization of rendered audio by blind listeners is established. Wersényi (2012) measured how blind listeners localize virtually rendered sound sources relative to sighted listeners and found the performance comparable, which matters twice for this study: the target users are visually impaired, and the rendered cue must be localizable by them without visual correction. Mendonça (2014) reviewed adaptation to altered and non-individualized head-related cues and found that localization accuracy with generic cues is initially degraded but improves reliably with training, grounding the expectation that a head-worn aid with a generic HRTF is usable after a short familiarization period, with no per-user HRTF measurement.

The generic-HRTF expectation has a precise boundary. Planinec et al. (2023) compared individual and generic head-related transfer functions for dynamic sources with head tracking and found that individualized transfer functions markedly improve elevation discrimination (83.6% versus 55.1% and 44.1% for the generic conditions), while azimuth gains were modest because interaural time and level differences are robust cues. The azimuth channel, in other words, survives non-individualized rendering and the elevation channel does not; this is exactly the split the present design builds on, with azimuth robust to non-individualized rendering and elevation carried by the renderer's HRTF and pinna cues ([§3.1.4](#314-system-design)).

The architectural precedent for tying rendered audio to head pose is close to the present system. Fiannaca et al. (2014) built Headlock, a head-mounted aid whose audio guidance is locked to the user's head orientation, and evaluated it with eight blind users traversing large open spaces, finding sonification and speech guidance both usable. Bujacz and Strumiłło (2016) reviewed the parameter mappings used in electronic travel aids, tone height, loudness, repetition rate, and ear of presentation, supplying the vocabulary from which the present mappings (sound position to azimuth and elevation, distance to level and direct-to-reverberant balance) are drawn, with the exact distance mapping a design choice.

### 2.5 Head-Pose Sensing and Inertial Tracking

Extracting orientation from a low-cost inertial measurement unit is a solved problem with a small set of standard answers. Madgwick et al. (2011) formulated a gradient-descent orientation filter that outputs a quaternion, runs at small sample rates on microcontrollers, and has become the de-facto standard for wearable orientation estimation; Mahony et al. (2008) provided the theoretical foundation of the complementary-filter family on the special orthogonal group; and Valenti et al. (2015) contributed an open-source quaternion filter that outperforms common implementations on public datasets. Together these works define the filter-selection space for the headpiece and pointer inertial units in this system ([§3.1.5](#315-details-of-the-components)).

Yaw accuracy is the one orientation axis that gravity alone cannot anchor, and the environment works against it. Roetenberg et al. (2005) showed that heading estimates degrade near ferromagnetic materials and demonstrated magnetic-disturbance compensation reaching about 1.4 degrees of static error. A room full of tables and appliances is exactly that environment, which bounds the yaw accuracy claims of any IMU-only aid and motivates the magnetometers added to the pointer and headpiece hardware in the present design, whose calibration and fusion are not yet implemented or verified ([§3.1.5](#315-details-of-the-components)).

Inertial position is a different story. Harle (2013) surveyed pedestrian inertial positioning and showed that position from double-integrated acceleration accumulates error far too quickly for absolute room-scale tracking, with foot-mounted zero-velocity-aided systems and map-fusion hybrids as the known remedies. Foxlin (2005) demonstrated the remedy in practice with shoe-mounted sensors reaching meter-level accuracy, explicitly motivated by mobile three-dimensional audio applications, and the head-worn case cannot reach that standard. These results anchor the present system's scope decision: position is treated as relative and valid over short traverses, and sound placement never consumes it ([§1.5](#15-scope-and-limitations)).

Recent studies inform the embedded sensing this system relies on. Franček et al. (2023) benchmarked Arduino-class, smartphone-class, and VR-class inertial units as head trackers for binaural synthesis and found all adequate for orientation, which validates the plan to drive spatialized audio from an embedded headpiece IMU. Alarifi et al. (2016) surveyed ultra-wideband indoor positioning, naming navigation for visually impaired people among the applications, and Zhuang et al. (2018) established camera- and photodiode-based LED localization at 0.1 to 0.35 meter class accuracy as a mature field. Both are adjacent positioning approaches outside the present design, which uses inertial orientation and a single-camera ArUco marker rather than radio ranging or LED beacons ([§3.1.5](#315-details-of-the-components)).

Localization of the pointer itself needs a marker the headpiece camera can detect cheaply and repeatedly, and the fiducial-marker literature supplies it. Garrido-Jurado et al. (2014) introduced the ArUco square-marker system, showing that generated binary markers selected for low inter-marker confusion are detected robustly under occlusion and lighting variation at real-time rates on modest hardware, with full pose recovery from a single detection. Wang and Olson (2016) pushed the square-tag family further with AprilTag 2, detecting reliably at lower resolutions, greater distances, and steeper viewing angles. Together they establish that a printed high-contrast square tag of known physical size yields bearing and range from one camera in a single detection step — the basis of the present system's passive pointer marker, which consumes the detected position only ([§3.1.4](#314-system-design)).

### 2.6 Time-of-Flight and Laser Ranging

Recent reviews confirm that laser and vision ranging have entered the assistive-cane mainstream. Zhang et al. (2024) surveyed a decade of smart wearable mobility aids bibliometrically and identified sensory-substitution feedback as one of the field's hotspots, and Mai et al. (2023) reviewed laser-sensing, vision-sensing, and laser-vision-fusion smart canes specifically, the closest survey-level context for a time-of-flight-ranging pointer. The sensing principle itself is well understood; the open question for this study is how its output is rendered, not whether it can range.

Wearable time-of-flight systems have been evaluated with the target population. Kilian et al. (2022) built a time-of-flight depth-camera glove encoding the relative distance and direction of nearby objects and tested it with eight blind and six blindfolded-sighted participants against a long cane. Xu et al. (2023) built a head-mounted obstacle-avoidance wearable that compensates head turns with an inertial unit so its forward-looking sensors remain aligned with the body, the inverse problem to the present system, which uses head orientation to keep the rendered sound at the world point the beam hit; the work is also a 3D-printed-housing precedent for the headpiece housing ([§3.1.5](#315-details-of-the-components)).

The exact sensor class this system targets has published performance at the distances the task requires. Juvinao et al. (2025) built a low-cost smart cane carrying two VL53L0X time-of-flight sensors with graded auditory and haptic feedback, reported better than 5 centimeter detection precision within 1 meter, and validated it with visually impaired users. Point time-of-flight ranging at room scale is therefore a proven and inexpensive sensing primitive; what remains unproven, and what this study contributes, is rendering its reading as head-relative spatial audio.

### 2.7 Evaluation Methodology for Mobility Aids

The evaluation of mobility aids has a settled experimental template. Roentgen et al. (2012b) constructed a standardized indoor mobility course for evaluating electronic mobility aids, with defined obstacle configurations and reproducible outcome measures, and it is the direct template for the present study's room course ([§3.1.2](#312-setting-and-participant)).

Participant-model evidence frames who should be tested and what to expect. dos Santos et al. (2021) compared ten visually impaired and thirty-one blindfolded sighted participants on the same cane course and found that blindfolded users walked significantly slower, which established blindfolded performance as a conservative estimate of VI performance and made the participant model a first-class design question in this field. Giudice et al. (2020) showed in a complex building that sighted and blind travelers achieved functionally equivalent navigation with the same nonvisual guidance and argued that sighted controls serve as a best-case bound. The present study recruits actual VI participants, consistent with its concept ([§1.5](#15-scope-and-limitations)), so these two studies serve as the field's participant-model context against which a VI-only evaluation is read.

The strongest evaluation designs pair objective performance with subjective usability. Nair et al. (2020) evaluated an indoor navigation assistant with an objective arm (walking speed, collisions, navigation errors) and a subjective arm (helpfulness, safety, ease of use) across blind and low-vision and blindfolded-sighted users, and this paired structure is the model for the present study's experiment design ([§3.1.3](#313-description-of-experiments)). Slade et al. (2021) provided the modern benchmark with impaired-vision participants across indoor and outdoor tasks measuring walking speed, cost of transport, and collisions, and reported a caution this design takes seriously: audio feedback caused users to overshoot heading targets while kinesthetic cues did not. The present aid is therefore framed as a positional report rather than a steering command.

Reviews of the field's methods find the norm weaker than its best studies. Romlay et al. (2021) reviewed ETA evaluation methodologies and exposed the prevalence of uncontrolled or participant-free testing, and El-taher et al. (2021) systematically reviewed urban navigation systems and their evaluation criteria. Measured against those norms, a within-subject aid-off versus aid-on comparison on a standardized course with performance metrics and validated questionnaires sits at the rigorous end of the field's practice.

### 2.8 Research with Visually Impaired Participants

Studying assistive technology with few participants is an established methodology, not an improvisation. Horner et al. (2005) codified single-subject research as a basis for evidence-based practice, defining its features and quality criteria, and Krasny-Pacini and Evans (2018) wrote the rehabilitation field's practical guide to such designs, with worked examples across rehabilitation domains including on/off evaluations of assistive devices.

The design-quality and reporting standards for the small-N family are explicit. Kratochwill et al. (2010) specified the design standards (phase length, baseline stability, minimum data points) and the visual-analysis procedure; Parker, Vannest, and Davis (2011) reviewed the nine non-overlap effect-size indices used to quantify small-N intervention effects; Parker, Vannest, Davis, and Sauber (2011) derived Tau-U, the index combining non-overlap with within-phase trend; and Tate et al. (2016) published the SCRIBE reporting checklist for single-case studies. Together these works define what a defensible small-N or single-case evaluation must measure, analyze, and report, and they ground this study's recommendation of a longitudinal single-case extension ([§5](#5-conclusions-and-recommendations)).

Against that background, the present study's participant model is deliberately modest and defensible: N = 6 to 8 actual VI participants with one visit each, adjacent to the 8-to-13 participant band recent VI-only device studies used (ten VI participants in dos Santos et al., 2021; thirteen blind users in Pittet et al., 2026; eight blind users each in Kilian et al., 2022 and Fiannaca et al., 2014), with the floor set at 6 because the paired analysis attains conventional significance from that n upward. The design trades recruitment breadth for controlled within-subject comparison, and its generalization limits are stated in [§1.5](#15-scope-and-limitations).

Consent practice with VI participants has its own literature. Saleh (2004) argued that consent validity does not depend on the written form and proposed recorded audio consent as the practically superior and legally equivalent record for visually impaired people. The present study's consent protocol follows that position with accessible formats (large print and screen-reader text) and a recorded-audio option ([§3.1.2](#312-setting-and-participant)).

### 2.9 Synthesis and Research Gap

Read together, the reviewed literatures show that every building block the present system needs has been demonstrated individually. Laser ranging to obstacles at head height dates to the LaserCane and is now inexpensive enough for consumer prototypes ([§2.2](#22-electronic-travel-aids-from-the-lasercane-to-smart-canes), [§2.6](#26-time-of-flight-and-laser-ranging)); spatial audio with head tracking is a validated display for navigation ([§2.4](#24-spatial-audio-and-head-tracked-binaural-rendering)); IMU orientation at embedded cost is validated ([§2.5](#25-head-pose-sensing-and-inertial-tracking)); distance-to-sound mappings are learnable ([§2.3](#23-auditory-sensory-substitution-and-sonification)); the evaluation methodology for the exact study design exists ([§2.7](#27-evaluation-methodology-for-mobility-aids)); and the small-N participant model has methodological and ethical footing ([§2.8](#28-research-with-visually-impaired-participants)).

What no reviewed system does is put these blocks together into one interaction rule. The gap is: no existing aid renders a single-point beam hit as exact, head-relative, live-tracked spatial audio on consumer IMU and time-of-flight hardware. The closest systems each stop short. The LaserCane ranged obstacles but reported fixed auditory alarms independent of head orientation (Benjamin et al., 1973; Benjamin & Ali, 1974). The vOICe and Sound of Vision render the full scene at a cognitive cost that penalizes mobility use (Caraiman et al., 2017; Meijer, 1992). The EyeCane renders distance but without head-relative spatial placement (Maidenbaum et al., 2014). The NOA vest renders spatialized audio but without user-controlled pointing (Pittet et al., 2026). The commercial ultrasonic aids evaluated by Roentgen et al. (2012a) report proximity without direction or elevation in the head frame.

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

Abidi, M. H., Siddiquee, A. N., Alkhalefah, H., & Srivastava, V. (2024). A comprehensive review of navigation systems for visually impaired individuals. *Heliyon, 10*(11), e31825. https://doi.org/10.1016/j.heliyon.2024.e31825

Alarifi, A., Al-Salman, A., Alsaleh, M., Alnafessah, A., Al-Hadhrami, S., Al-Ammar, M. A., & Al-Khalifa, H. S. (2016). Ultra wideband indoor positioning technologies: Analysis and recent advances. *Sensors, 16*(5), 707. https://doi.org/10.3390/s16050707

Bach-y-Rita, P., Collins, C. C., Saunders, F. A., White, B., & Scadden, L. (1969). Vision substitution by tactile image projection. *Nature, 221*(5184), 963–964. https://doi.org/10.1038/221963a0

Benjamin, J. M., Ali, N. A., & Schepis, A. F. (1973). A laser cane for the blind. In *Proceedings of the San Diego Medical Symposium* (pp. 443–450). San Diego, CA.

Benjamin, J. M., & Ali, N. A. (1974). An improved laser cane for the blind. *Proceedings of SPIE, 0040*, Quantitative Imagery in the Biomedical Sciences II. https://doi.org/10.1117/12.953809

Borenstein, J., & Ulrich, I. (1997). The GuideCane — A computerized travel aid for the active guidance of blind pedestrians. In *Proceedings of the IEEE International Conference on Robotics and Automation (ICRA 1997)* (pp. 1283–1288). Albuquerque, NM.

Bujacz, M., Skulimowski, P., & Strumiłło, P. (2011). Sonification of 3D scenes using personalized spatial audio to aid visually impaired persons. In *Proceedings of the 17th International Conference on Auditory Display (ICAD 2011)*. Budapest, Hungary.

Bujacz, M., & Strumiłło, P. (2016). Sonification: Review of auditory display solutions in electronic travel aids for the blind. *Archives of Acoustics, 41*(3), 401–414.

Caraiman, S., Morar, A., Owczarek, M., Burlacu, A., Rzeszotarski, D., Botezatu, N., Herghelegiu, P., Moldoveanu, F., Strumillo, P., & Moldoveanu, A. (2017). Computer vision for the visually impaired: The Sound of Vision system. In *Proceedings of the IEEE International Conference on Computer Vision Workshops (ICCVW 2017)* (pp. 1480–1489). Venice, Italy. https://doi.org/10.1109/ICCVW.2017.175

Dakopoulos, D., & Bourbakis, N. G. (2010). Wearable obstacle avoidance electronic travel aids for blind: A survey. *IEEE Transactions on Systems, Man, and Cybernetics, Part C (Applications and Reviews), 40*(1), 25–35. https://doi.org/10.1109/TSMCC.2009.2021255

Dodds, A. G., Armstrong, J. D., & Shingledecker, C. A. (1981). The Nottingham Obstacle Detector: Development and evaluation. *Journal of Visual Impairment & Blindness, 75*(5), 203–209.

dos Santos, A. D. P., Medola, F. O., Cinelli, M. J., Garcia Ramirez, A. R., & Sandnes, F. E. (2021). Are electronic white canes better than traditional canes? A comparative study with blind and blindfolded participants. *Universal Access in the Information Society, 20*, 93–103. https://doi.org/10.1007/s10209-020-00712-z

Dunai, L., Peris-Fajarnés, G., Santiago Praderas, V., Defez Garcia, B., & Lengua Lengua, I. (2010). Real-time assistance prototype — A new navigation aid for blind people. In *IECON 2010 — 36th Annual Conference of the IEEE Industrial Electronics Society* (pp. 1173–1178). Glendale, AZ.

El-taher, F. E.-z., Taha, A., Courtney, J., & McKeever, S. (2021). A systematic review of urban navigation systems for visually impaired people. *Sensors, 21*(9), 3103. https://doi.org/10.3390/s21093103

Elmannai, W., & Elleithy, K. (2017). Sensor-based assistive devices for visually-impaired people: Current status, challenges, and future directions. *Sensors, 17*(3), 565. https://doi.org/10.3390/s17030565

Ferrand, S., Alouges, F., & Aussal, M. (2019). HRTF and panning evaluations for binaural audio guidance. In *Proceedings of the 23rd International Congress on Acoustics (ICA 2019)*. Aachen, Germany.

Fiannaca, A., Apostolopoulos, I., & Folmer, E. (2014). Headlock: A wearable navigation aid that helps blind cane users traverse large open spaces. In *Proceedings of the 16th International ACM SIGACCESS Conference on Computers & Accessibility (ASSETS '14)* (pp. 19–26). https://doi.org/10.1145/2661334.2661453

Foxlin, E. (2005). Pedestrian tracking with shoe-mounted inertial sensors. *IEEE Computer Graphics and Applications, 25*(6), 38–46. https://doi.org/10.1109/MCG.2005.140

Franček, P., Jambrošić, K., Horvat, M., & Planinec, V. (2023). The performance of inertial measurement unit sensors on various hardware platforms for binaural head-tracking applications. *Sensors, 23*(2), 872. https://doi.org/10.3390/s23020872

Garrido-Jurado, S., Muñoz-Salinas, R., Madrid-Cuevas, F. J., & Marín-Jiménez, M. J. (2014). Automatic generation and detection of highly reliable fiducial markers under occlusion. *Pattern Recognition, 47*(6), 2280–2292. https://doi.org/10.1016/j.patcog.2014.01.005

GBD 2019 Blindness and Vision Impairment Collaborators, Bourne, R. R. A., Steinmetz, J. D., Flaxman, S., Briant, P. S., Taylor, H. R., et al. (2021). Trends in prevalence of blindness and distance and near vision impairment over 30 years: An analysis for the Global Burden of Disease Study. *The Lancet Global Health, 9*(2), e130–e143. https://doi.org/10.1016/S2214-109X(20)30425-3

Giudice, N. A., Guenther, B. A., Kaplan, T. M., Anderson, S. M., Knuesel, R. J., & Cioffi, J. F. (2020). Use of an indoor navigation system by sighted and blind travelers: Performance similarities across visual status and age. *ACM Transactions on Accessible Computing, 13*(3), Article 11. https://doi.org/10.1145/3407191

Gori, M., Cappagli, G., Tonelli, A., Baud-Bovy, G., & Finocchietti, S. (2016). Devices for visually impaired people: High technological devices with low user acceptance and no adaptability for children. *Neuroscience & Biobehavioral Reviews, 69*, 79–88. https://doi.org/10.1016/j.neubiorev.2016.06.043

Harle, R. (2013). A survey of indoor inertial positioning systems for pedestrians. *IEEE Communications Surveys & Tutorials, 15*(3), 1281–1293. https://doi.org/10.1109/SURV.2012.121912.00075

Horner, R. H., Carr, E. G., Halle, J., McGee, G., Odom, S., & Wolery, M. (2005). The use of single-subject research to identify evidence-based practice in special education. *Exceptional Children, 71*(2), 165–179. https://doi.org/10.1177/001440290507100203

Juvinao, S. B., Lopez, H. J., & Olivares, C. Y. (2025). Smart cane with ToF-based obstacle detection and multimodal feedback for visually impaired users. In *2025 IEEE 21st International Conference on Body Sensor Networks (BSN)* (pp. 1–4). Los Angeles, CA. https://doi.org/10.1109/BSN66969.2025.11337584

Kilian, J., Neugebauer, A., Scherffig, L., & Wahl, S. (2022). The unfolding space glove: A wearable spatio-visual to haptic sensory substitution device for blind people. *Sensors, 22*(5), 1859. https://doi.org/10.3390/s22051859

Kratochwill, T. R., Hitchcock, J., Horner, R. H., Levin, J. R., Odom, S. L., Rindskopf, D. M., & Shadish, W. R. (2010). *Single-case designs technical documentation* (Version 1.0, Pilot). What Works Clearinghouse. https://ies.ed.gov/ncee/wwc/Document/229

Krasny-Pacini, A., & Evans, J. J. (2018). Single-case experimental designs to assess intervention effectiveness in rehabilitation: A practical guide. *Annals of Physical and Rehabilitation Medicine, 61*(3), 164–179. https://doi.org/10.1016/j.rehab.2017.12.002

Kuriakose, B., Shrestha, R., & Sandnes, F. E. (2022). Tools and technologies for blind and visually impaired navigation support: A review. *IETE Technical Review, 39*(1), 3–18. https://doi.org/10.1080/02564602.2020.1819893

Madgwick, S. O. H., Harrison, A. J. L., & Vaidyanathan, R. (2011). Estimation of IMU and MARG orientation using a gradient descent algorithm. In *2011 IEEE International Conference on Rehabilitation Robotics (ICORR)* (pp. 1–7). Zurich, Switzerland. https://doi.org/10.1109/ICORR.2011.5975346

Mahony, R., Hamel, T., & Pflimlin, J.-M. (2008). Nonlinear complementary filters on the special orthogonal group. *IEEE Transactions on Automatic Control, 53*(5), 1203–1218. https://doi.org/10.1109/TAC.2008.923738

Mai, C., Xie, D., Zeng, L., Li, Z., Li, Z., Qiao, Z., Qu, Y., Liu, G., & Li, L. (2023). Laser sensing and vision sensing smart blind cane: A review. *Sensors, 23*(2), 869. https://doi.org/10.3390/s23020869

Maidenbaum, S., Hanassy, S., Abboud, S., Buchs, G., Chebat, D.-R., Levy-Tzedek, S., & Amedi, A. (2014). The "EyeCane", a new electronic travel aid for the blind: Technology, behavior & swift learning. *Restorative Neurology and Neuroscience, 32*(6), 813–824. https://doi.org/10.3233/RNN-130351

Manduchi, R., & Kurniawan, S. (2011). Mobility-related accidents experienced by people with visual impairment. *Insight: Research and Practice in Visual Impairment and Blindness, 4*(2), 44–54.

Meijer, P. B. L. (1992). An experimental system for auditory image representations. *IEEE Transactions on Biomedical Engineering, 39*(2), 112–121. https://doi.org/10.1109/10.121642

Mendonça, C. (2014). A review on auditory space adaptations to altered head-related cues. *Frontiers in Neuroscience, 8*, 219. https://doi.org/10.3389/fnins.2014.00219

Messaoudi, M. D., Menelas, B.-A. J., & Mcheick, H. (2022). Review of navigation assistive tools and technologies for the visually impaired. *Sensors, 22*(20), 7888. https://doi.org/10.3390/s22207888

Nair, V., Olmschenk, G., Seiple, W. H., & Zhu, Z. (2020). ASSIST: Evaluating the usability and performance of an indoor navigation assistant for blind and visually impaired people. *Assistive Technology, 34*(3), 289–299. https://doi.org/10.1080/10400435.2020.1809553

National Research Council. (1986). *Electronic travel aids: New directions for research*. Washington, DC: National Academies Press. https://doi.org/10.17226/1011

Parker, R. I., Vannest, K. J., & Davis, J. L. (2011). Effect size in single-case research: A review of nine nonoverlap techniques. *Behavior Modification, 35*(4), 303–322. https://doi.org/10.1177/0145445511399147

Parker, R. I., Vannest, K. J., Davis, J. L., & Sauber, S. B. (2011). Combining nonoverlap and trend for single-case research: Tau-U. *Behavior Therapy, 42*(2), 284–299. https://doi.org/10.1016/j.beth.2010.08.006

Pittet, C. E., Villar Ortega, E., Fabien, M., Wallace, M. T., Gori, M., & Murray, M. M. (2026). Efficacy of electronic travel aids for the blind and visually impaired during wayfinding. *Scientific Reports, 16*, Article 6423. https://doi.org/10.1038/s41598-026-37578-9

Piyasena, P., Olvera-Herrera, V. O., Chan, V. F., Clarke, M., Wright, D. M., MacKenzie, G., Virgili, G., & Congdon, N. (2021). Vision impairment and traffic safety outcomes in low-income and middle-income countries: A systematic review and meta-analysis. *The Lancet Global Health, 9*(10), e1411–e1422. https://doi.org/10.1016/S2214-109X(21)00303-X

Planinec, V., Reijniers, J., Horvat, M., Peremans, H., & Jambrošić, K. (2023). The accuracy of dynamic sound source localization and recognition ability of individual head-related transfer functions in binaural audio systems with head tracking. *Applied Sciences, 13*(9), 5254. https://doi.org/10.3390/app13095254

Roentgen, U. R., Gelderblom, G. J., & de Witte, L. P. (2012a). User evaluation of two electronic mobility aids for persons who are visually impaired: A quasi-experimental study using a standardized mobility course. *Assistive Technology, 24*(2), 110–120. https://doi.org/10.1080/10400435.2012.659794

Roentgen, U. R., Gelderblom, G. J., & de Witte, L. P. (2012b). The development of an indoor mobility course for the evaluation of electronic mobility aids for persons who are visually impaired. *Assistive Technology, 24*(3), 143–154.

Roetenberg, D., Luinge, H. J., Baten, C. T. M., & Veltink, P. H. (2005). Compensation of magnetic disturbances improves inertial and magnetic sensing of human body segment orientation. *IEEE Transactions on Neural Systems and Rehabilitation Engineering, 13*(3), 395–405. https://doi.org/10.1109/TNSRE.2005.847353

Romlay, M. R. M., Toha, S. F., Ibrahim, A. M., & Venkat, I. (2021). Methodologies and evaluation of electronic travel aids for the visually impaired people: A review. *Bulletin of Electrical Engineering and Informatics, 10*(3), 1747–1758.

Saleh, G. M. (2004). Consent of the blind and visually impaired: A time to change practice. *British Journal of Ophthalmology, 88*(2), 310–311. https://doi.org/10.1136/bjo.2003.025239

Schwartz, B. S., King, S., & Bell, T. (2024). EchoSee: An assistive mobile application for real-time 3D environment reconstruction and sonification supporting enhanced navigation for people with vision impairments. *Bioengineering, 11*(8), 831. https://doi.org/10.3390/bioengineering11080831

Slade, P., Tambe, A., & Kochenderfer, M. J. (2021). Multimodal sensing and intuitive steering assistance improve navigation and mobility for people with impaired vision. *Science Robotics, 6*(59), eabg6594. https://doi.org/10.1126/scirobotics.abg6594

Tate, R. L., Perdices, M., Rosenkoetter, U., Shadish, W., Vohra, S., Barlow, D. H., Horner, R., Kazdin, A., Kratochwill, T., McDonald, S., Sampson, M., Shamseer, L., Togher, L., Albin, R., Backman, C., Douglas, J., Evans, J. J., Gast, D., Manolov, R., … Wilson, B. (2016). The Single-Case Reporting Guideline In BEhavioural Interventions (SCRIBE) 2016 statement. *Archives of Scientific Psychology, 4*(1), 1–9. https://doi.org/10.1037/arc0000026

Valenti, R. G., Dryanovski, I., & Xiao, J. (2015). Keeping a good attitude: A quaternion-based orientation filter for IMUs and MARGs. *Sensors, 15*(8), 19302–19330. https://doi.org/10.3390/s150819302

Ward, J., & Meijer, P. (2010). Visual experiences in the blind induced by an auditory sensory substitution device. *Consciousness and Cognition, 19*(1), 492–500. https://doi.org/10.1016/j.concog.2009.10.006

Wang, J., & Olson, E. (2016). AprilTag 2: Efficient and robust fiducial detection. In *2016 IEEE/RSJ International Conference on Intelligent Robots and Systems (IROS)* (pp. 4193–4198). IEEE. https://doi.org/10.1109/IROS.2016.7759617

Wersényi, G. (2012). Virtual localization by blind persons. *Journal of the Audio Engineering Society, 60*(7/8), 579–586.

Xu, P., Song, A., & Wang, K. (2023). Intelligent head-mounted obstacle avoidance wearable for the blind and visually impaired. *Sensors, 23*(23), 9598. https://doi.org/10.3390/s23239598

Zhang, X., Huang, X., Ding, Y., Long, L., Li, W., & Xu, X. (2024). Advancements in smart wearable mobility aids for visual impairments: A bibliometric narrative review. *Sensors, 24*(24), 7986. https://doi.org/10.3390/s24247986

Zhuang, Y., Hua, L., Qi, L., Yang, J., Cao, P., Cao, Y., Wu, Y., Thompson, J., & Haas, H. (2018). A survey of positioning systems using visible LED lights. *IEEE Communications Surveys & Tutorials, 20*(3), 1963–1988. https://doi.org/10.1109/COMST.2018.2806558

## Appendices

## Curriculum Vitae
