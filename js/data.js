/* Cartas personalizadas ("Especial"). Fase 2: añadir imágenes reales en `image`. */
const CUSTOM_CARDS = [
  { id: 's001', number: 1, name: 'Carta Misteriosa A', type: 'Especial', description: 'Descripción de ejemplo de la carta A.', image: '', unlocked: false },
  { id: 's002', number: 2, name: 'Carta Misteriosa B', type: 'Fuego',     description: 'Descripción de ejemplo de la carta B.', image: '', unlocked: false },
  { id: 's003', number: 3, name: 'Carta Misteriosa C', type: 'Agua',      description: 'Descripción de ejemplo de la carta C.', image: '', unlocked: false }
];

/* Configuración de la intro. Cambia ids / textos / imágenes aquí. */
const INTRO_CONFIG = {
  oakImage: '',      // ruta a un PNG propio del Profesor (vacío = sprite SVG por defecto)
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
    { id: 'red',   label: 'Rojo',  image: '' },
    { id: 'blue',  label: 'Azul',  image: '' },
    { id: 'green', label: 'Verde', image: '' }
  ]
};
