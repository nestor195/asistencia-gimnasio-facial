// Envoltorio de face-api.js: modelos locales, cámara y detección de un rostro.
// Los modelos se cargan desde ./models (van en el repo), así que no hay llamadas a servicios externos.

const RUTA_MODELOS = './models';
const OPCIONES_DETECTOR = { inputSize: 416, scoreThreshold: 0.45 };

let modelosCargados = false;
let promesaCarga = null;

function api() {
  const faceapi = globalThis.faceapi;
  if (!faceapi) throw new Error('face-api.js no se cargó');
  return faceapi;
}

export function cargarModelos(alProgresar = () => {}) {
  if (promesaCarga) return promesaCarga;
  const faceapi = api();
  promesaCarga = (async () => {
    // Elegir backend explícitamente: WebGL si está, si no CPU. Evita que TensorFlow
    // intente bajar sus propios binarios desde una ruta que el sitio no publica.
    try {
      if (faceapi.tf) {
        await faceapi.tf.setBackend('webgl').catch(() => faceapi.tf.setBackend('cpu'));
        await faceapi.tf.ready().catch(() => {});
      }
    } catch {
      /* si no hay backend disponible, el error real aparece al detectar */
    }
    alProgresar('Detector de rostros');
    await faceapi.nets.tinyFaceDetector.loadFromUri(RUTA_MODELOS);
    alProgresar('Puntos faciales');
    await faceapi.nets.faceLandmark68Net.loadFromUri(RUTA_MODELOS);
    alProgresar('Reconocimiento');
    await faceapi.nets.faceRecognitionNet.loadFromUri(RUTA_MODELOS);
    modelosCargados = true;
    return true;
  })().catch((error) => {
    promesaCarga = null; // permitir reintentar
    throw error;
  });
  return promesaCarga;
}

export function modelosListos() {
  return modelosCargados;
}

export function opcionesDeteccion() {
  return new (api().TinyFaceDetectorOptions)(OPCIONES_DETECTOR);
}

// Devuelve { descriptor: Float32Array(128), caja, score } o null si no hay rostro.
export async function detectarRostro(fuente) {
  const faceapi = api();
  const resultado = await faceapi
    .detectSingleFace(fuente, opcionesDeteccion())
    .withFaceLandmarks()
    .withFaceDescriptor();
  if (!resultado) return null;
  return {
    descriptor: Array.from(resultado.descriptor),
    caja: {
      x: resultado.detection.box.x,
      y: resultado.detection.box.y,
      ancho: resultado.detection.box.width,
      alto: resultado.detection.box.height,
    },
    score: resultado.detection.score,
  };
}

export async function listarCamaras() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
  const dispositivos = await navigator.mediaDevices.enumerateDevices();
  return dispositivos
    .filter((d) => d.kind === 'videoinput')
    .map((d, indice) => ({ id: d.deviceId, nombre: d.label || `Cámara ${indice + 1}` }));
}

export async function iniciarCamara({ deviceId, video, ancho = 1280, alto = 720 } = {}) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Este navegador no expone la cámara (getUserMedia).');
  }
  const restricciones = {
    audio: false,
    video: deviceId
      ? { deviceId: { exact: deviceId }, width: { ideal: ancho }, height: { ideal: alto } }
      : { facingMode: 'user', width: { ideal: ancho }, height: { ideal: alto } },
  };
  const stream = await navigator.mediaDevices.getUserMedia(restricciones);
  if (video) {
    video.srcObject = stream;
    await video.play().catch(() => {});
  }
  return stream;
}

export function detenerCamara(stream) {
  if (!stream) return;
  stream.getTracks().forEach((track) => track.stop());
}

// Foto cuadrada del rostro para usarla como avatar del socio.
export function capturarFoto(video, lado = 240) {
  const anchoVideo = video.videoWidth || 640;
  const altoVideo = video.videoHeight || 480;
  const ladoMenor = Math.min(anchoVideo, altoVideo);
  const lienzo = document.createElement('canvas');
  lienzo.width = lado;
  lienzo.height = lado;
  const ctx = lienzo.getContext('2d');
  ctx.translate(lado, 0);
  ctx.scale(-1, 1); // espejo, igual que la vista previa
  ctx.drawImage(
    video,
    (anchoVideo - ladoMenor) / 2,
    (altoVideo - ladoMenor) / 2,
    ladoMenor,
    ladoMenor,
    0,
    0,
    lado,
    lado
  );
  return lienzo.toDataURL('image/jpeg', 0.82);
}
