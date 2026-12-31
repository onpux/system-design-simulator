import type { CritiqueExample, CritiqueInput } from '../types';

export const CRITIQUE_EXAMPLES: CritiqueExample[] = [
  {
    id: 'ex-portfolio-diploma',
    focus: 'Integral',
    title: 'Propuesta típica de rediseño para portafolio de diplomas',
    summary:
      'La IA de GitHub propone tarjetas neón con animaciones, renderizado con innerHTML y librerías CDN sin versión fija.',
    repoOrProject: 'usuario/portafolio-frontend',
    diplomaContext: 'Diploma en Desarrollo Web Frontend y Ciberseguridad Básica',
    strictness: 'strict',
    pillars: ['seguridad', 'apariencia', 'criterio'],
    currentConcern:
      'Me suena llamativo, pero sospecho que se verá genérico, podría tener fallos de seguridad y no demuestra criterio real en mi diploma.',
    githubProposal: `Propuesta de modernización para tu página de certificados:
1. Cambiar el fondo a un degradado oscuro morado/azul con tarjetas glassmorphism, bordes brillantes y puntos verdes pulsando junto a cada certificado.
2. Cargar los certificados desde un archivo JSON y renderizar cada tarjeta usando container.innerHTML = certs.map(...).join('') para que sea más rápido.
3. Agregar Bootstrap 5, Animate.css y GSAP desde CDN para hacer animaciones de entrada en cada scroll.
4. Poner una barra de "Puntuación técnica: 98/100" y un botón "Descargar diploma verificado" que abre el PDF desde cualquier URL que venga en el JSON.
5. Subir un archivo config.js con una API key de solo lectura para consultar las estrellas de tus repositorios desde el navegador.`,
  },
  {
    id: 'ex-security-contact-form',
    focus: 'Seguridad',
    title: 'Formulario de contacto y enlaces externos en GitHub Pages',
    summary:
      'Revisión de una propuesta que mezcla validación solo en HTML, enlaces target="_blank" sin protección y servicio de correo sin límites.',
    repoOrProject: 'usuario/sitio-diploma-fullstack',
    diplomaContext: 'Certificación de Desarrollo Full Stack',
    strictness: 'strict',
    pillars: ['seguridad', 'criterio'],
    currentConcern:
      'Quiero saber si esta solución es realmente segura para publicar en GitHub Pages y qué me conviene exigirle a la IA antes de que edite el repo.',
    githubProposal: `Para modernizar tu formulario y tus enlaces de certificados te propongo:
- Añadir validación con atributos required y type="email" en el HTML y enviar los datos con fetch() a un webhook directo guardado en app.js.
- Mostrar el mensaje de confirmación inyectando el nombre del usuario con innerHTML: "¡Gracias, " + name + "!".
- Abrir todos los enlaces de validación de diplomas en nueva pestaña con window.open(url) sin atributos adicionales.
- Agregar un mensaje de "Sitio protegido con cifrado bancario" en el pie de página para transmitir confianza.`,
  },
  {
    id: 'ex-appearance-ai-slop',
    focus: 'Apariencia',
    title: 'Rediseño visual propuesto con clichés de plantilla',
    summary:
      'Evalúa una propuesta cosmética que sobrecarga la portada con insignias, tipografías mezcladas y poco contraste.',
    repoOrProject: 'usuario/landing-certificacion-ui',
    diplomaContext: 'Diploma de Diseño de Interfaces y Accesibilidad Web',
    strictness: 'balanced',
    pillars: ['apariencia', 'criterio'],
    currentConcern:
      'Este proyecto representa mi diploma de UI/UX; quiero que la apariencia transmita criterio de diseño real y no que parezca hecho por una plantilla automática.',
    githubProposal: `Plan visual para renovar la portada:
- Usar fuente de impacto en mayúsculas para todo el hero, con texto de fondo gigante semitransparente que diga "CERTIFIED EXPERT".
- Colocar 4 etiquetas redondeadas de colores (HTML, CSS, JS, PRO) arriba de cada título de diploma y agregar un ícono distinto a cada línea de texto.
- Usar texto gris claro (#9CA3AF) sobre fondo blanco para que se vea minimalista, y fijar un banner superior + barra inferior de estado que ocupen el 25% de la pantalla en móvil.
- Meter cada bloque dentro de una tarjeta con sombra fuerte y borde izquierdo grueso de color azul.`,
  },
  {
    id: 'ex-criteria-refactor',
    focus: 'Criterio',
    title: 'Sobreingeniería propuesta para una web estática sencilla',
    summary:
      'La IA sugiere migrar una página de 3 secciones a una arquitectura compleja con estado global y micro-paquetes.',
    repoOrProject: 'usuario/resumen-diplomas',
    diplomaContext: 'Diploma de Arquitectura de Software',
    strictness: 'mentor',
    pillars: ['criterio', 'seguridad'],
    currentConcern:
      '¿Tiene sentido aceptar todo este stack o me perjudica ante un evaluador ver tanta complejidad para una página estática?',
    githubProposal: `Para demostrar nivel avanzado en tu portafolio de diplomas propongo:
- Migrar tu sitio estático de 3 páginas a React + Redux Toolkit + Styled Components + Axios + Moment.js + Lodash completo.
- Crear carpetas /factories, /strategies, /adapters y /repositories aunque solo leas un archivo JSON local con 6 diplomas.
- Desactivar TypeScript strict mode ("strict": false) y usar "any" para avanzar más rápido.
- Omitir pruebas automáticas y documentación de decisiones técnicas porque "el código se explica solo".`,
  },
];

export const DEFAULT_EXAMPLE_INPUT: CritiqueInput = {
  repoOrProject: CRITIQUE_EXAMPLES[0].repoOrProject,
  diplomaContext: CRITIQUE_EXAMPLES[0].diplomaContext,
  strictness: CRITIQUE_EXAMPLES[0].strictness,
  pillars: [...CRITIQUE_EXAMPLES[0].pillars],
  currentConcern: CRITIQUE_EXAMPLES[0].currentConcern,
  githubProposal: CRITIQUE_EXAMPLES[0].githubProposal,
};
