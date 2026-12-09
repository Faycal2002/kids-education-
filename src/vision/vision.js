// Vision : caméra + analyse du visage, entièrement dans le navigateur.
// Aucune image n'est envoyée ni enregistrée. On garde seulement des mesures
// (regard, présence, expression) et, si le parent l'accepte, l'empreinte du visage.

const MODEL_URL = `${import.meta.env.BASE_URL}models`;
const MATCH_THRESHOLD = 0.55; // distance max entre deux empreintes du même enfant
const TICK_MS = 260;
const DESCRIPTOR_EVERY_MS = 2500;

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const MOODS = { happy: "joyeux", neutral: "calme", surprised: "surpris", sad: "soucieux", fearful: "soucieux", angry: "agacé", disgusted: "agacé" };

let faceapi = null;
let loading = null;

export const vision = {
  ready: false,
  stream: null,
  video: null,
  running: false,

  supported: () => Boolean(navigator.mediaDevices?.getUserMedia),

  /** Charge la librairie et les modèles (une seule fois). À appeler tôt, en arrière-plan. */
  preload() {
    loading ??= (async () => {
      faceapi = await import("@vladmandic/face-api");
      await faceapi.tf.ready();
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
      this.ready = true;
    })().catch((error) => {
      loading = null;
      throw error;
    });
    return loading;
  },

  async start(video) {
    this.video = video;
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      audio: false,
    });
    video.srcObject = this.stream;
    await video.play();
  },

  stop() {
    this.running = false;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
  },

  async detect(withDescriptor) {
    if (!this.ready || !this.stream || this.video.readyState < 2) return null;
    const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.45 });
    let task = faceapi.detectSingleFace(this.video, options).withFaceLandmarks().withFaceExpressions();
    if (withDescriptor) task = task.withFaceDescriptor();
    return (await task) || null;
  },

  measure(det) {
    const p = det.landmarks.positions;
    const eyeL = p[36];
    const eyeR = p[45];
    const nose = p[30];
    const mouthY = (p[48].y + p[54].y) / 2;
    const eyeMid = { x: (eyeL.x + eyeR.x) / 2, y: (eyeL.y + eyeR.y) / 2 };
    const eyeDist = dist(eyeL, eyeR) || 1;
    const ear = (e) => (dist(e[1], e[5]) + dist(e[2], e[4])) / (2 * dist(e[0], e[3]) || 1);
    const box = det.detection.box;
    return {
      yaw: (nose.x - eyeMid.x) / eyeDist, // tête tournée gauche / droite
      pitch: (nose.y - eyeMid.y) / (mouthY - eyeMid.y || 1), // tête levée / baissée
      ear: (ear(p.slice(36, 42)) + ear(p.slice(42, 48))) / 2, // ouverture des yeux
      cx: (box.x + box.width / 2) / (this.video.videoWidth || 640),
      cy: (box.y + box.height / 2) / (this.video.videoHeight || 480),
    };
  },

  distanceTo(profile, descriptor) {
    if (!profile?.descriptors?.length || !descriptor) return Infinity;
    return Math.min(...profile.descriptors.map((d) => faceapi.euclideanDistance(d, descriptor)));
  },

  /**
   * Analyse continue. onFrame reçoit :
   * { state: "focused" | "away" | "eyes-closed" | "absent", mood, confusion, gaze, identity?, descriptor? }
   * La position « attentive » de l'enfant est apprise toute seule sur les premières images.
   */
  loop(onFrame, { profile, wantDescriptors }) {
    this.running = true;
    const samples = [];
    let baseline = null;
    let closedSince = 0;
    let lastDescriptor = 0;

    const tick = async () => {
      if (!this.running) return;
      const now = performance.now();
      const withDescriptor = (profile || wantDescriptors()) && now - lastDescriptor > DESCRIPTOR_EVERY_MS;
      let det = null;
      try {
        det = await this.detect(withDescriptor);
      } catch {
        det = null;
      }
      if (!this.running) return;
      if (!det) {
        closedSince = 0;
        onFrame({ state: "absent" });
        return setTimeout(tick, TICK_MS);
      }
      if (withDescriptor) lastDescriptor = now;

      const m = this.measure(det);
      if (!baseline) {
        samples.push(m);
        if (samples.length >= 10) {
          baseline = {
            yaw: median(samples.map((s) => s.yaw)),
            pitch: median(samples.map((s) => s.pitch)),
            ear: median(samples.map((s) => s.ear)),
          };
        }
      }
      const base = baseline || { yaw: 0, pitch: m.pitch, ear: m.ear };
      const away = Math.abs(m.yaw - base.yaw) > 0.22 || Math.abs(m.pitch - base.pitch) > 0.24;
      if (m.ear < base.ear * 0.62) closedSince ||= now;
      else closedSince = 0;
      const eyesClosed = closedSince && now - closedSince > 1300; // on ignore les clignements

      const state = eyesClosed ? "eyes-closed" : away ? "away" : "focused";
      if (state === "focused" && baseline) {
        // L'enfant bouge un peu sur sa chaise : la référence s'adapte doucement.
        baseline.yaw += (m.yaw - baseline.yaw) * 0.01;
        baseline.pitch += (m.pitch - baseline.pitch) * 0.01;
      }

      const e = det.expressions;
      const top = Object.entries(e).sort((a, b) => b[1] - a[1])[0][0];
      const frame = {
        state,
        mood: MOODS[top] || "calme",
        confusion: (e.sad || 0) + (e.fearful || 0) + (e.angry || 0) + (e.disgusted || 0),
        gaze: { x: m.cx, y: m.cy },
        frontal: Math.abs(m.yaw) < 0.25,
      };
      if (det.descriptor) {
        frame.descriptor = Array.from(det.descriptor);
        if (profile) {
          const distance = this.distanceTo(profile, det.descriptor);
          frame.identity = { distance, match: distance < MATCH_THRESHOLD };
        }
      }
      onFrame(frame);
      setTimeout(tick, TICK_MS);
    };
    tick();
  },
};
