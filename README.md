# Aforo — Control de asistencia para gimnasio por reconocimiento facial

Demo funcional de un sistema de recepción para gimnasio: el socio se acerca a la cámara, el navegador reconoce su rostro y marca el ingreso; en el mismo lugar se ve si la cuota está al día o vencida.

**▶ [Probar la demo](https://nestor195.github.io/asistencia-gimnasio-facial/)** — se abre en el navegador, sin instalar nada. Para el ingreso por rostro hace falta una cámara y darle permiso.

Corre **entero en el navegador**. No hay backend, no hay subida de imágenes y no se llama a ningún servicio externo: los modelos de reconocimiento viajan con el sitio y el padrón, los rostros y el historial se guardan en IndexedDB.

> Demo de portfolio. No es un control de acceso de producción: una foto puede engañar al reconocimiento. Los datos que cargues quedan en tu navegador.

## Capturas

**Panel.** Socios activos, presentes del día, cuotas vencidas, asistencias de los últimos 14 días y cuotas a revisar.

![Panel con socios activos, presentes hoy, cuotas vencidas y el gráfico de asistencias de los últimos 14 días](capturas/panel.png)

**Ingreso.** Detección continua sobre el video de la cámara: el recuadro sigue el rostro y a la derecha aparece el socio reconocido, con la similitud y el estado de la cuota. Si la misma persona vuelve a pasar, el anti-duplicado no repite el ingreso.

![Pantalla de ingreso por rostro: recuadro de detección sobre el video y el socio reconocido con 100% de similitud](capturas/ingreso.png)

**Socios.** Padrón con plan, estado de cuota, rostro registrado y asistencias del mes.

![Listado de socios con estado de cuota y si tiene rostro registrado](capturas/socios.png)

**Asistencias.** Historial con filtros por fecha, socio y método (facial o manual), y exportación a CSV.

![Historial de asistencias con filtros y estado de la cuota de cada ingreso](capturas/asistencias.png)

**Ajustes.** Umbral de coincidencia, ventana anti-duplicado, cámara preferida, respaldo JSON y borrado total.

![Ajustes de reconocimiento facial, cámara, datos y privacidad](capturas/ajustes.png)

## Funcionalidad

- **Ingreso por rostro en vivo.** Detección continua con `face-api.js` (TinyFaceDetector + landmarks + descriptor de 128 valores) sobre el video de la cámara, con recuadro de seguimiento y similitud calculada.
- **Anti-duplicado.** Si la misma persona sigue frente a la cámara, no se vuelve a marcar el ingreso dentro de la ventana configurada (5 minutos por defecto).
- **Alta de socios con captura de rostro.** Tres muestras por socio, promedio por comparación contra todos los descriptores guardados; la foto del rostro queda como avatar.
- **Cuotas.** Plan mensual, trimestral o anual, vencimiento, estado *al día / por vencer / vencida*, renovación con un clic sin perder días ya pagados.
- **Panel.** Socios activos, presentes del día, cuotas vencidas, asistencias de los últimos 14 días y cuotas a revisar.
- **Historial de asistencias.** Filtros por fecha, socio y método (facial o manual), exportación a CSV.
- **Ingreso manual.** Para cuando la cámara no está disponible o el socio todavía no tiene rostro registrado.
- **Datos de ejemplo, respaldo JSON y borrado total** desde Ajustes.
- **Ajustes de reconocimiento.** Umbral de coincidencia, ventana anti-duplicado, días de aviso de cuota, cámara preferida y sonido de confirmación.

## Cómo correrlo

Cualquier servidor estático sirve. La cámara requiere `https` o `localhost`.

```bash
python3 -m http.server 8080
# abrir http://localhost:8080
```

Con Node también: `npx serve .`

Para probarlo: **Ajustes → Cargar datos de ejemplo** arma un padrón de 14 socios con un mes de asistencias, y **Socios → Registrar rostro** habilita el ingreso por cámara.

## Estructura

```
index.html shell de la aplicación
app.css sistema de diseño (claro/oscuro automático, responsive)
app.js arranque, navegación y vista de Ingreso (cámara + detección)
core.js lógica pura: cuotas, fechas, distancias y coincidencias
db.js persistencia en IndexedDB (socios, asistencias, ajustes)
face.js envoltorio de face-api.js: modelos, cámara, descriptores
datos.js estado compartido, carga, respaldo y datos de ejemplo
vistas-panel.js Panel y Asistencias
vistas-socios.js Socios, ficha, captura de rostro e ingreso manual
vistas-ajustes.js Ajustes
core.test.mjs pruebas de la lógica de dominio
models/ pesos de los modelos de face-api.js (van en el repo)
vendor/face-api.js face-api.js 1.7.15 (build UMD con TensorFlow.js incluido)
```

Sin frameworks ni build: JavaScript vanilla con módulos ES y un único archivo de estilos. Los nombres de los campos guardados llevan prefijo por tabla (`s_` socios, `a_` asistencias).

## Pruebas

```bash
node --test
```

Cubren el cálculo de estado de cuota, renovaciones, fechas locales, distancia euclidiana entre descriptores, elección de la mejor coincidencia con umbral, la ventana anti-duplicado y los agregados del panel.

## Cómo funciona el reconocimiento

1. `tiny_face_detector` ubica el rostro en cada cuadro (se analiza un cuadro cada ~550 ms, no todos, para no cargar la máquina).
2. `face_landmark_68` marca los puntos faciales.
3. `face_recognition` devuelve un descriptor de 128 números.
4. Se compara el descriptor contra todos los guardados con distancia euclidiana; gana el más cercano y solo se acepta si queda por debajo del umbral (0,50 por defecto).
5. La "similitud" que muestra la interfaz es `1 − distancia` en porcentaje, para que sea legible en recepción.

Todo el procesamiento ocurre en el navegador con WebGL.

## Límites conocidos

- Es una demo de portfolio: los datos viven en el navegador de cada equipo. Para uso real hace falta un backend con padrón compartido, autenticación y respaldo.
- El reconocimiento facial no es un control de acceso fuerte: se puede engañar con una foto. Un producto real suma prueba de vida.
- El umbral conviene calibrarlo con las condiciones de luz de cada lugar.
- La comparación es lineal contra todos los socios; con miles de socios habría que pasar a un índice vectorial.
