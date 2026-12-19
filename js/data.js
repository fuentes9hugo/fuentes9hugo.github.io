/* =========================================================================
   EXPEDICIÓN ASTURIAS '26 — CONTENIDO
   -------------------------------------------------------------------------
   Todo el texto de la página sale de aquí (menos la portada y las bandas):
   - days     -> los cinco capítulos del viaje. Sus fotos tienen que estar en gallery
   - gallery  -> fotos y vídeos; 'day' es el filtro en el que salen
   - quotes   -> cada frase de antes con su respuesta de después
   - bets     -> result: true (pasó) o false (no pasó)
   ========================================================================= */

window.TRIP = {
  // photos: la primera es la grande. 'casa: true' añade el enlace al juego de la casa
  days: [
    {
      n: 1, date: 'Domingo 13', title: 'El freno, el cachopo y la casa',
      places: ['Cudillero', 'Gijón', 'Casa rural'],
      text: [
        'Cogemos el coche de alquiler, automático, y Oscar avisa de que el freno está muy sensible. Tardamos un buen rato en descubrir que el freno estaba perfecto: <b>estaba frenando con el pie izquierdo.</b>',
        'Primera parada, Cudillero: subida al mirador y un pueblo precioso. Después, Gijón: cachopo y chorizo a la sidra en Tierra Astur y un paseo para bajarlos. Y por la noche, la casa rural. Dormimos allí. Con miedo, pero dormimos.',
      ],
      photos: ['hugo-oscar-cudillero', 'cachopo', 'haciendo-la-cama-dormir-los-3'],
      casa: true,
    },
    {
      n: 2, date: 'Lunes 14', title: 'Los lagos, sin filtros',
      places: ['Lagos de Covadonga', 'Cangas de Onís', 'Ribadesella'],
      text: [
        'Mañana entera en los lagos de Covadonga, con comida incluida. Sol, agua azul y cero cobertura mental. <b>Todo precioso, y mira que lo intentamos estropear con las poses.</b>',
        'Por la tarde, Cangas de Onís y su puente, muy bonito. Y Ribadesella, que no nos encantó. En su defensa: era de noche y estuvimos un rato.',
      ],
      photos: ['los-3-en-covadonga', 'covadonga-3', 'oscar-cangasde-onis-puente'],
    },
    {
      n: 3, date: 'Martes 15', title: 'El Cares, con una baja',
      places: ['Ruta del Cares', 'Oviedo'],
      text: [
        'Oscar amanece malo y se queda fuera. Hugo y Roge hacen la ruta del Cares mano a mano, <b>y vuelven los dos. Juntos. Hablándose.</b>',
        'Comemos cerca de un pueblo pequeño, donde un pájaro se sienta a la mesa con más confianza que nadie. De ahí a Oviedo: hotel y primera vuelta por la ciudad.',
      ],
      photos: ['ruta-del-cares', 'pajaro-2', 'hugo-ruta-del-cares'],
    },
    {
      n: 4, date: 'Miércoles 16', title: 'La osa existe',
      places: ['Senda del Oso', 'Oviedo'],
      text: [
        'Senda del Oso y, contra todo pronóstico, <b>osa.</b> Ella a su lado de la valla y nosotros al nuestro, que es como mejor se llevan estas cosas.',
        'Comida en un pueblo, vuelta al hotel, terminamos la peli pendiente y salimos a por regalos. Por la noche, los tres en un bar arreglando la vida hasta tarde. No la arreglamos, pero lo mejor del viaje también fue eso.',
      ],
      photos: ['oso-senda-del-oso', 'roge-hugo-senda-del-oso', 'senda-del-oso-3'],
    },
    {
      n: 5, date: 'Jueves 17', title: 'Última vuelta',
      places: ['Oviedo', 'Aeropuerto'],
      text: [
        'Mañana corta: los regalos que faltaban, la última vuelta por Oviedo y al aeropuerto.',
        '<b>Salimos tres y volvimos tres.</b> Nadie se lo esperaba, y menos las apuestas. Ahora toca pensar en la siguiente.',
      ],
      photos: ['oviedo'],
    },
  ],

  members: [
    {
      id: 'hugo',
      name: 'Hugo',
      nick: 'Calzonazos',
      role: 'El bromista empanado',
      photo: 'img/web/hugo.jpg',
      face: 'img/web/face-hugo.jpg',
      focus: '58% 35%',
      tags: ['Pica a Roge', 'Se supo un plan', 'Superviviente'],
      color: '#e9b44c',
    },
    {
      id: 'roge',
      name: 'Roge',
      nick: 'Kika la loca',
      role: 'La contraria oficial',
      photo: 'img/web/roge.jpg',
      face: 'img/web/face-roge.jpg',
      focus: '35% 25%',
      tags: ['Una hora sin quejarse', 'Eligió la peli', 'Superviviente'],
      color: '#e4572e',
    },
    {
      id: 'oscar',
      name: 'Oscar',
      nick: 'El empleado del mes',
      role: 'El romántico hambriento',
      photo: 'img/web/oscar.jpg',
      face: 'img/web/face-oscar.jpg',
      focus: '50% 35%',
      tags: ['Frena con el izquierdo', 'Cachopo entero', 'Superviviente'],
      color: '#7fae6a',
    },
    {
      id: 'lidia',
      name: 'Lidia',
      nick: 'La coja',
      role: 'Baja por esguince',
      photo: 'img/web/lidia.jpg',
      face: 'img/web/face-lidia.jpg',
      focus: '50% 35%',
      tags: ['Lesionada', 'Animando desde el sofá'],
      color: '#9aa5a0',
      out: true,
    },
  ],

  // Cada valor es [lo que se preveía antes del viaje, lo que pasó]. Con null no hay previsión
  stats: {
    labels: [
      { key: 'oso', label: 'Sobrevivir a un oso' },
      { key: 'orientacion', label: 'Orientación' },
      { key: 'quejas', label: 'Quejas por hora' },
      { key: 'comer', label: 'Capacidad de comer' },
      { key: 'amor', label: 'Riesgo de enamorarse' },
      { key: 'sidra', label: 'Escanciar sin tirar la mitad' },
      { key: 'enterarse', label: 'Enterarse de algo' },
      { key: 'freno', label: 'Control del freno' },
    ],
    people: {
      hugo: {
        survival: 34,
        survivalNote: 'La osa ni lo miró. Le ha dolido un poco.',
        values: { oso: [34, 100], orientacion: [18, 62], quejas: [12, 15], comer: [62, 81], amor: [25, 8], sidra: [78, 11], enterarse: [6, 51] },
        power: 'Saberse el plan del día antes de las 12:00. Pasó una vez y hay testigos',
        weakness: 'Preguntar "¿y ahora a dónde vamos?" el resto de los días',
      },
      roge: {
        survival: 87,
        survivalNote: 'Cinco días con dos hombres. Lo del oso era lo fácil.',
        values: { oso: [87, 100], orientacion: [64, 78], quejas: [100, 93], comer: [48, 66], amor: [2, 2], sidra: [55, 14], enterarse: [81, 88] },
        power: 'Decir algo bueno de un hombre, en serio y sin ironía',
        weakness: 'Nos desesperó en menos de dos días, según lo previsto',
      },
      oscar: {
        survival: 52,
        survivalNote: 'Cayó malo un día y resucitó al siguiente.',
        values: { oso: [52, 100], orientacion: [55, 57], quejas: [71, 64], comer: [100, 100], amor: [99, 4], sidra: [66, 12], enterarse: [49, 20], freno: [null, 3] },
        overflow: ['comer'],
        power: 'Terminarse un cachopo entero y no abrir el portátil ni una vez',
        weakness: 'El pie izquierdo',
      },
    },
  },

  counters: [
    { value: 3, label: 'supervivientes', note: 'Previsto: dos y medio' },
    { value: 1, label: 'osa vista', note: 'Previsto: 0' },
    { value: 2, label: 'bajas', note: 'Lidia, y Oscar un día' },
    { value: 1, label: 'hora seguida sin quejas de Roge', note: 'Previsto: 0' },
  ],

  quotes: [
    { who: 'roge', before: '¿Varios días encerrada con dos tíos? Esto no es un viaje, es un experimento social. Y la cobaya soy yo.', after: 'El experimento ha terminado. La cobaya está bien y quiere repetir. Los otros dos siguen en observación.' },
    { who: 'hugo', before: 'No hace falta correr más que el oso. Basta con correr más que Roge.', after: 'Había una valla. Aun así, yo tenía controlado dónde estaba Roge.' },
    { who: 'oscar', before: 'Yo voy por el paisaje. El paisaje de un cachopo de dos kilos con una asturiana sirviéndome la sidra.', after: 'El cachopo, entero. La asturiana, ni rastro. La sidra me la serví yo, y casi toda acabó en el suelo.' },
    { who: 'roge', before: 'Ya os digo yo que va a llover. Y si sale el sol, me quejaré del sol.', after: 'Salió el sol. Me quejé del sol. Soy una mujer de palabra.' },
    { who: 'hugo', before: '¿El vuelo es el domingo? Ah, vale, vale... ¿y a qué hora era? ¿Y a dónde vamos?', after: 'Llegué al aeropuerto con tiempo y un día me supe el plan antes de las doce. Que conste en acta.' },
    { who: 'oscar', before: 'Me llevo el portátil por si acaso, que tengo un marrón que flipas. Me lo he buscado yo, pero bueno.', after: 'Ni lo abrí. Y lo del freno: el coche era raro. Lo sigo manteniendo.' },
    { who: 'lidia', before: 'Disfrutad por mí. Pero tampoco mucho, que me pico.', after: 'He visto las fotos. Os pasasteis. A la próxima voy, aunque sea a la pata coja.' },
  ],

  // result: true = ha pasado, false = no ha pasado, null = pendiente
  bets: [
    { id: 'b1', text: 'Roge consigue desesperar a los demás en menos de 2 días', odds: 2.25, result: true },
    { id: 'b2', text: 'A Hugo se lo come un oso', odds: 5.5, result: false },
    { id: 'b3', text: 'Oscar se enamora de una asturiana y se queda a vivir', odds: 1.3, result: false },
    { id: 'b4', text: 'Oscar abre el portátil para trabajar al menos una vez', odds: 1.15, result: false },
    { id: 'b5', text: 'Hugo se pierde y hay que ir a buscarlo', odds: 1.8, result: false },
    { id: 'b6', text: 'Roge dice algo bueno de un hombre (en serio, sin ironía)', odds: 25.0, result: true },
    { id: 'b7', text: 'Oscar se termina un cachopo entero él solo', odds: 1.05, result: true },
    { id: 'b8', text: 'Alguien escancia sidra sin tirar la mitad al suelo', odds: 8.0, result: false },
    { id: 'b9', text: 'Vemos un oso de verdad (y no es Oscar recién levantado)', odds: 12.0, result: true },
    { id: 'b10', text: 'Llueve todos los días del viaje', odds: 1.4, result: false },
    { id: 'b11', text: 'Hugo se sabe el plan del día antes de las 12:00', odds: 9.0, result: true },
    { id: 'b12', text: 'Roge pasa una hora seguida sin quejarse', odds: 50.0, result: true },
    { id: 'b13', text: 'Hugo pica tanto a Roge que ella intenta volverse andando', odds: 3.75, result: false },
    { id: 'b14', text: 'Hugo llega al aeropuerto con el tiempo justísimo', odds: 2.1, result: false },
    { id: 'b15', text: 'Lidia aparece por sorpresa con las muletas', odds: 33.0, result: false },
    { id: 'b16', text: 'Alguien vuelve con una boina o un llavero de vaca', odds: 2.6, result: true },
  ],

  // src: nombre del archivo en img/web/viaje/ (la miniatura, con el mismo nombre, en viaje/mini/).
  // w y h reservan el hueco antes de que cargue. Vídeos: { day, type: 'video', src: 'ruta/completa.mp4', w, h, caption }
  gallery: [
    { day: 1, src: 'hugo-cudillero', w: 1200, h: 1600, caption: 'Cudillero. Bajando al mirador, que luego hay que subir' },
    { day: 1, src: 'cudillero-2', w: 1600, h: 1200, caption: 'Cudillero, apilado con mucho criterio' },
    { day: 1, src: 'hugo-oscar-cudillero', w: 1600, h: 1200, caption: 'Posado totalmente natural' },
    { day: 1, src: 'oscar-hugo-cudillero', w: 1600, h: 1200, caption: 'Dos cenicientos. El coche de alquiler iba peor' },
    { day: 1, src: 'cudillero-acantilado', w: 1204, h: 1599, caption: 'El Cantábrico, tranquilo por una vez' },
    { day: 1, src: 'oscar-cudillero', w: 1600, h: 1200, caption: 'Oscar reflexionando. Probablemente sobre el freno' },
    { day: 1, src: 'cudillero', w: 1204, h: 1600, caption: 'El pueblo entero cabe en una foto' },
    { day: 1, src: 'hugo-cudillero-2', w: 1600, h: 1200, caption: 'Mirando al infinito, o a una gaviota' },
    { day: 1, src: 'don-pelayo-gijon', w: 1204, h: 1599, caption: 'Don Pelayo, Gijón' },
    { day: 1, src: 'cachopo', w: 1200, h: 1600, caption: 'El cachopo. No sobrevivió' },
    { day: 1, src: 'chorizo-sidra', w: 1600, h: 1200, caption: 'Chorizo a la sidra en Tierra Astur' },
    { day: 1, src: 'oscar-sidra', w: 1600, h: 1200, caption: 'Oscar escanciando. El suelo también bebió' },
    { day: 1, src: 'haciendo-la-cama-dormir-los-3', w: 1600, h: 1200, caption: 'Juntando camas. Por el frío, claro' },
    { day: 2, src: 'casa-rural-vistas-detras', w: 1204, h: 1600, caption: 'Lo que había detrás de la casa al amanecer' },
    { day: 2, src: 'burro-casa-rural', w: 1204, h: 1599, caption: 'El vecino. Lleva ahí toda la noche' },
    { day: 2, src: 'covadonga-3', w: 1600, h: 1204, caption: 'Lagos de Covadonga' },
    { day: 2, src: 'los-3-en-covadonga', w: 828, h: 1472, caption: 'Los tres. La prueba de que fuimos' },
    { day: 2, src: 'roge-covadonga-3', w: 1600, h: 1200, caption: 'Roge, sin quejarse. Documento histórico' },
    { day: 2, src: 'hugo-roge-covadonga', w: 1200, h: 1600, caption: 'Hugo y Roge contemplando algo importante' },
    { day: 2, src: 'covadonga-roge-pies', w: 1600, h: 1200, caption: 'La mejor butaca del viaje' },
    { day: 2, src: 'covadonga-2', w: 1600, h: 1204, caption: 'Sol en diciembre' },
    { day: 2, src: 'oscar-covadonga', w: 1600, h: 1200, caption: 'Oscar, camino de ninguna parte' },
    { day: 2, src: 'hugo-covadonga', w: 1200, h: 1600, caption: 'Hugo, para dar escala' },
    { day: 2, src: 'roge-covadonga-2', w: 1600, h: 1200, caption: 'Roge, con caballo al fondo' },
    { day: 2, src: 'covadonga-5', w: 1200, h: 1600, caption: 'Azul, sin filtro' },
    { day: 2, src: 'hugo-roge-covadonga-3', w: 1200, h: 1600, caption: 'Reunión a la orilla' },
    { day: 2, src: 'roge-covadonga', w: 1204, h: 1600, caption: 'Contraluz con mochila' },
    { day: 2, src: 'covadonga-4', w: 1600, h: 1204, caption: 'El lago, desde las piedras' },
    { day: 2, src: 'roge-foto-covadonga', w: 1200, h: 1600, caption: 'La fotógrafa fotografiada' },
    { day: 2, src: 'oscar-hugo-covadonga', w: 1600, h: 1200, caption: 'Busca a los dos' },
    { day: 2, src: 'covadonga', w: 1204, h: 1600, caption: 'Los Picos, al fondo' },
    { day: 2, src: 'comida-covadonga', w: 1600, h: 1200, caption: 'Comer con vistas' },
    { day: 2, src: 'arroz-con-leche', w: 1600, h: 1200, caption: 'Arroz con leche, requemado como debe ser' },
    { day: 2, src: 'vistas-en-covadonga', w: 1600, h: 1200, caption: 'Por encima de las nubes' },
    { day: 2, src: 'santuario-covadonga', w: 1204, h: 1600, caption: 'La basílica de Covadonga' },
    { day: 2, src: 'hugo-roge-santuario-covadonga', w: 1200, h: 1600, caption: 'De camino a pedir perdón' },
    { day: 2, src: 'cafeteria-covadonga', w: 1200, h: 1600, caption: 'Café, estufa y ganas de no irse' },
    { day: 2, src: 'puente-romano-cangas-de-onis', w: 1600, h: 1204, caption: 'El puente de Cangas de Onís' },
    { day: 2, src: 'oscar-cangasde-onis-puente', w: 1204, h: 1599, caption: 'Oscar, guardián del puente' },
    { day: 2, src: 'cangas-de-onis', w: 1200, h: 1600, caption: 'El otro puente de Cangas' },
    { day: 3, src: 'ruta-del-cares', w: 1204, h: 1599, caption: 'La ruta del Cares' },
    { day: 3, src: 'hugo-ruta-del-cares', w: 1200, h: 1600, caption: 'Hay un Hugo en esta foto. Suerte' },
    { day: 3, src: 'pajaro-2', w: 1204, h: 1599, caption: 'El cuarto integrante, en la mesa' },
    { day: 3, src: 'pajaro', w: 1204, h: 1599, caption: 'El cuarto integrante, posando' },
    { day: 4, src: 'oso-senda-del-oso', w: 1204, h: 1599, caption: 'La osa. De verdad. No es Oscar recién levantado' },
    { day: 4, src: 'roge-hugo-senda-del-oso', w: 1200, h: 1600, caption: 'Senda del Oso, en busca del oso' },
    { day: 4, src: 'senda-del-oso', w: 1204, h: 1599, caption: 'Nubes, por fin' },
    { day: 4, src: 'senda-del-oso-3', w: 1200, h: 1600, caption: 'La senda, para nosotros solos' },
    { day: 5, src: 'oviedo', w: 1204, h: 1599, caption: 'Oviedo, despidiéndose con niebla' },
  ],
};
