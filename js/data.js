/* =========================================================================
   EXPEDICIÓN ASTURIAS '26 — CONTENIDO
   -------------------------------------------------------------------------
   Todo el texto de la página sale de aquí. Para actualizar después del viaje:
   - quotes.after  -> añade las frases de "después del viaje"
   - bets[].result -> true (pasó), false (no pasó) o null (pendiente)
   - gallery       -> cambia los placeholders por { type: 'img'|'video', src, caption }
   ========================================================================= */

window.TRIP = {
  // Salida del vuelo (hora peninsular, UTC+1 en diciembre)
  departure: '2026-12-13T09:05:00+01:00',

  members: [
    {
      id: 'hugo',
      name: 'Hugo',
      nick: 'Calzonazos',
      role: 'El bromista empanado',
      photo: 'img/web/hugo.jpg',
      face: 'img/web/face-hugo.jpg',
      focus: '58% 35%',
      tags: ['Pica a Roge', 'No se entera', 'Va a la suya'],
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
      tags: ['Se queja de todo', 'Odia a los hombres', 'Viaja con dos'],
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
      tags: ['Comida > mujeres', 'Mucho trabajo', 'Se lo busca'],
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

  stats: {
    labels: [
      { key: 'oso', label: 'Sobrevivir a un oso' },
      { key: 'orientacion', label: 'Orientación' },
      { key: 'quejas', label: 'Quejas por hora' },
      { key: 'comer', label: 'Capacidad de comer' },
      { key: 'amor', label: 'Riesgo de enamorarse' },
      { key: 'sidra', label: 'Aguante con la sidra' },
      { key: 'enterarse', label: 'Enterarse de algo' },
    ],
    people: {
      hugo: {
        survival: 34,
        survivalNote: 'Corre bien, pero se para a mirar vacas.',
        values: { oso: 34, orientacion: 18, quejas: 12, comer: 62, amor: 25, sidra: 78, enterarse: 6 },
        power: 'Encontrar el comentario tonto perfecto en el peor momento',
        weakness: 'Preguntar "¿y ahora a dónde vamos?" cada 20 minutos',
      },
      roge: {
        survival: 87,
        survivalNote: 'El oso la escucha quejarse y se da la vuelta.',
        values: { oso: 87, orientacion: 64, quejas: 100, comer: 48, amor: 2, sidra: 55, enterarse: 81 },
        overflow: ['quejas'],
        power: 'Llevar la contraria hasta al GPS (y ganar)',
        weakness: 'Compartir coche, mesa y aire con dos hombres',
      },
      oscar: {
        survival: 52,
        survivalNote: 'Si el oso lleva un cachopo, se lo quita.',
        values: { oso: 52, orientacion: 55, quejas: 71, comer: 100, amor: 99, sidra: 66, enterarse: 49 },
        overflow: ['comer', 'amor'],
        power: 'Terminarse un cachopo de 2 kg y pedir postre',
        weakness: 'Una asturiana escanciando sidra',
      },
    },
  },

  counters: [
    { value: 3, label: 'valientes' },
    { value: 1, label: 'esguince' },
    { value: 0, label: 'osos vistos (de momento)' },
    { value: 9999, label: 'quejas previstas de Roge', suffix: '+' },
  ],

  quotes: {
    before: [
      { who: 'roge', text: '¿Varios días encerrada con dos tíos? Esto no es un viaje, es un experimento social. Y la cobaya soy yo.' },
      { who: 'hugo', text: 'No hace falta correr más que el oso. Basta con correr más que Roge.' },
      { who: 'oscar', text: 'Yo voy por el paisaje. El paisaje de un cachopo de dos kilos con una asturiana sirviéndome la sidra.' },
      { who: 'roge', text: 'Ya os digo yo que va a llover. Y si sale el sol, me quejaré del sol.' },
      { who: 'hugo', text: '¿El vuelo es el domingo? Ah, vale, vale... ¿y a qué hora era? ¿Y a dónde vamos?' },
      { who: 'oscar', text: 'Me llevo el portátil por si acaso, que tengo un marrón que flipas. Me lo he buscado yo, pero bueno.' },
      { who: 'lidia', text: 'Disfrutad por mí. Pero tampoco mucho, que me pico.' },
    ],
    // Rellenar a la vuelta: { who: 'hugo', text: '...' }
    after: [],
  },

  // result: null = pendiente, true = ha pasado, false = no ha pasado
  bets: [
    { id: 'b1', text: 'Roge consigue desesperar a los demás en menos de 2 días', odds: 2.25, result: null },
    { id: 'b2', text: 'A Hugo se lo come un oso', odds: 5.5, result: null },
    { id: 'b3', text: 'Oscar se enamora de una asturiana y se queda a vivir', odds: 1.3, result: null },
    { id: 'b4', text: 'Oscar abre el portátil para trabajar al menos una vez', odds: 1.15, result: null },
    { id: 'b5', text: 'Hugo se pierde y hay que ir a buscarlo', odds: 1.8, result: null },
    { id: 'b6', text: 'Roge dice algo bueno de un hombre (en serio, sin ironía)', odds: 25.0, result: null },
    { id: 'b7', text: 'Oscar se termina un cachopo entero él solo', odds: 1.05, result: null },
    { id: 'b8', text: 'Alguien escancia sidra sin tirar la mitad al suelo', odds: 8.0, result: null },
    { id: 'b9', text: 'Vemos un oso de verdad (y no es Oscar recién levantado)', odds: 12.0, result: null },
    { id: 'b10', text: 'Llueve todos los días del viaje', odds: 1.4, result: null },
    { id: 'b11', text: 'Hugo se sabe el plan del día antes de las 12:00', odds: 9.0, result: null },
    { id: 'b12', text: 'Roge pasa una hora seguida sin quejarse', odds: 50.0, result: null },
    { id: 'b13', text: 'Hugo pica tanto a Roge que ella intenta volverse andando', odds: 3.75, result: null },
    { id: 'b14', text: 'Hugo llega al aeropuerto con el tiempo justísimo', odds: 2.1, result: null },
    { id: 'b15', text: 'Lidia aparece por sorpresa con las muletas', odds: 33.0, result: null },
    { id: 'b16', text: 'Alguien vuelve con una boina o un llavero de vaca', odds: 2.6, result: null },
  ],

  // type: 'img' | 'video' | 'placeholder'. span: 'wide' | 'tall' | 'big' (opcional)
  gallery: [
    { type: 'img', src: 'img/web/covadonga-2.jpg', caption: 'Teaser: Lagos de Covadonga', span: 'tall', teaser: true },
    { type: 'placeholder', icon: 'camera', caption: 'Primera foto de grupo (con hueco para Lidia)' },
    { type: 'placeholder', icon: 'video', caption: 'Vídeo: Roge quejándose del frío', span: 'wide' },
    { type: 'img', src: 'img/web/cows.jpg', caption: 'Teaser: las verdaderas dueñas de Asturias', span: 'tall', teaser: true },
    { type: 'placeholder', icon: 'camera', caption: 'Oscar frente a su primer cachopo' },
    { type: 'placeholder', icon: 'camera', caption: 'Hugo perdido (otra vez)' },
    { type: 'img', src: 'img/web/town.jpg', caption: 'Teaser: pueblos de postal', span: 'tall', teaser: true },
    { type: 'placeholder', icon: 'video', caption: 'Vídeo: escanciando sidra (mal)', span: 'wide' },
    { type: 'placeholder', icon: 'camera', caption: 'Avistamiento de oso (o de vaca)' },
    { type: 'placeholder', icon: 'camera', caption: 'La foto que nadie quiere que se publique' },
  ],
};
