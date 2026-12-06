'use strict';
// Datos del juego: criaturas, armas y mejoras. Cambia estos números para ajustar la dificultad.
window.Datos = {
  DURACION_NOCHE: 300,      // segundos hasta que emerge el jefe (5 minutos)
  ISLA_RADIO: 540,

  JUGADORA: { vida: 100, velocidad: 150, iman: 85, radio: 12 },
  FARO: { luz: 100, radio: 30, regeneracion: 1.6 },

  ENEMIGOS: {
    cangrejo: { nombre: 'Cangrejo de ceniza', radio: 13, vida: 11, velocidad: 68, dano: 7, xp: 1, masa: 1 },
    anguila:  { nombre: 'Anguila sombría',    radio: 11, vida: 7,  velocidad: 118, dano: 6, xp: 1, masa: 0.7 },
    medusa:   { nombre: 'Medusa apagaluces',  radio: 15, vida: 18, velocidad: 38, dano: 5, xp: 3, masa: 1.2, alFaro: true, drenaje: 1.5 },
    bruto:    { nombre: 'Ermitaño de coral',  radio: 24, vida: 90, velocidad: 46, dano: 14, xp: 8, masa: 4 },
    jefe:     { nombre: 'Abisal, el Devorador de Luz', radio: 58, vida: 3800, velocidad: 54, dano: 25, xp: 0, masa: 1000 }
  },

  // Cada arma tiene 5 niveles. Las tablas indican el valor en cada nivel.
  ARMAS: {
    destello: {
      nombre: 'Destello del candil',
      descs: [
        'Lanza destellos de luz contra la criatura más cercana.',
        '+1 destello en cada ráfaga.',
        'Más daño y los destellos atraviesan a 1 criatura.',
        'Disparas un 20 % más rápido.',
        '+1 destello, más daño y atraviesan a 2 criaturas.'
      ],
      dano: [15, 15, 20, 20, 26], cd: [0.85, 0.8, 0.75, 0.6, 0.52], n: [1, 2, 2, 2, 3], perfora: [0, 0, 1, 1, 2]
    },
    arpon: {
      nombre: 'Arpón ballenero',
      descs: [
        'Lanza un arpón que lo atraviesa todo hacia donde miras.',
        '+33 % de daño.',
        '+1 arpón en abanico.',
        'Se recarga un 20 % más rápido y hace más daño.',
        '+1 arpón y aún más daño.'
      ],
      dano: [30, 40, 40, 52, 64], cd: [1.7, 1.7, 1.7, 1.36, 1.3], n: [1, 1, 2, 2, 3]
    },
    gaviotas: {
      nombre: 'Gaviotas guardianas',
      descs: [
        'Dos gaviotas vuelan en círculo a tu alrededor y picotean.',
        '+1 gaviota.',
        'Picotean más fuerte y vuelan más lejos.',
        '+1 gaviota y vuelan más rápido.',
        '+1 gaviota y máxima fiereza.'
      ],
      n: [2, 3, 3, 4, 5], dano: [8, 8, 12, 13, 17], radio: [62, 62, 78, 80, 88], vel: [2.6, 2.6, 2.8, 3.3, 3.6]
    },
    haz: {
      nombre: 'Haz del faro',
      descs: [
        'El haz giratorio del faro quema a las criaturas que toca.',
        'Más daño y más alcance.',
        'El haz gira más rápido y llega más lejos.',
        'Mucho más daño.',
        '¡Un segundo haz en sentido contrario!'
      ],
      dps: [24, 34, 38, 60, 66], largo: [380, 440, 520, 540, 600], vel: [0.8, 0.8, 1.05, 1.1, 1.15], haces: [1, 1, 1, 1, 2]
    },
    campana: {
      nombre: 'Campana de niebla',
      descs: [
        'Cada pocos segundos, una onda de sonido daña y empuja a las criaturas cercanas.',
        'Onda más grande y más fuerte.',
        'Suena más a menudo.',
        'Onda mucho más grande.',
        'Máximo estruendo: más daño y más frecuencia.'
      ],
      cd: [3.2, 3.0, 2.4, 2.3, 1.8], radio: [110, 135, 140, 175, 190], dano: [16, 22, 24, 30, 42]
    }
  },

  PASIVAS: {
    botas:       { nombre: 'Botas de agua',        max: 5, desc: '+10 % de velocidad al moverte.' },
    chubasquero: { nombre: 'Chubasquero remendado', max: 5, desc: '+20 de vida máxima y te curas 20.' },
    te:          { nombre: 'Té de algas',           max: 5, desc: 'Recuperas 0,5 de vida por segundo.' },
    brujula:     { nombre: 'Brújula imantada',      max: 4, desc: '+30 % de radio para atraer cristales.' },
    mecha:       { nombre: 'Mecha de repuesto',     max: 4, desc: 'El faro gana +25 de luz máxima y se reaviva del todo.' },
    lente:       { nombre: 'Lente pulida',          max: 5, desc: '+10 % de daño de todas tus armas.' },
    engranaje:   { nombre: 'Engranaje engrasado',   max: 5, desc: 'Tus armas se recargan un 8 % más rápido.' }
  },

  // Se ofrecen cuando ya no quedan mejoras disponibles.
  EXTRAS: {
    caldo:  { nombre: 'Caldo de pescado', desc: 'Te curas 30 de vida.' },
    aceite: { nombre: 'Aceite de lámpara', desc: 'El faro recupera 40 de luz.' }
  }
};
