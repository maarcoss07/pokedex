/* Cartas caseras. Clave = nº Pokédex (1-1025) → estrella ★ y bloque propio en la ficha.
   Claves > 1025 = entradas extra (necesitan `name`; se registran por nº, ej. 2001). */
const CUSTOM_CARDS = {
  133:   { image: 'assets/cartas/eevee.png', title: 'El Eevee original', note: 'No hace falta viajar a Kanto para encontrar al mejor Eevee', isCustom: true },
  2001: { name: 'Carta Misteriosa', image: 'assets/cartas/extra1.jpg', title: 'Edición Especial', note: 'Carta extra', isCustom: true }
};

/* Configuración de la intro. Cambia ids / textos / imágenes aquí. */
const INTRO_CONFIG = {
  oakImage: 'assets/oak.png',      // ruta a un PNG propio del Profesor (vacío = sprite SVG por defecto)
  delibirdId: 225,
  sprite: {          // {id} = número de la Pokédex Nacional
    gif: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/{id}.gif',
    png: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/{id}.png',
    cry: 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/{id}.ogg'
  },
  starters: [
    { id: 1, name: 'Bulbasaur',  type: 'Planta/Veneno', color: '#4caf50', description: 'Lleva una semilla en el lomo desde que nace. Es tranquilo y muy leal.' },
    { id: 4, name: 'Charmander', type: 'Fuego',         color: '#ff7043', description: 'La llama de su cola refleja su ánimo. Es valiente y adora el calor.' },
    { id: 7, name: 'Squirtle',   type: 'Agua',          color: '#42a5f5', description: 'Se esconde en su caparazón y lanza chorros de agua con gran puntería.' }
  ],
  skins: [           // image vacío = sprite pixel-art por defecto (ids: red, blue, green)
    { id: 'red',   label: 'Rojo',  image: 'assets/rojo.png' },
    { id: 'green', label: 'Verde', image: 'assets/hoja.png' },
    { id: 'dani',  label: 'Dani',  image: 'assets/sprite_dani.png' }
  ]
};