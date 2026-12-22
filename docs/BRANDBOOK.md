# Brandbook de ERPlora

**Versión 1 · 8 de noviembre de 2026.** Esta es la norma visual de Hub, SaaS, web pública y componentes
compartidos. La fuente técnica es `@erplora/ui`: `src/shell/brandbook.ts` cataloga las paletas,
`src/shell/theme/variables.css` define marca y estados, `src/shell/theme/palettes.css` las variantes y
`src/shell/theme/brand.css` las primitivas. La presentación se puede recorrer en [brandbook.html](./brandbook.html).

## 1. Idea de marca

ERPlora es una plataforma central rodeada de módulos. La interfaz debe sentirse **clara, cercana,
moderna y trabajadora**: el contenido manda, el azul identifica la plataforma y el color señala una
acción o un estado, nunca decora por decorar.

- **Una sola marca, siete expresiones.** La paleta cambia el acento y los neutros; no cambia la
  jerarquía, los componentes, los datos ni el significado de las acciones.
- **Superficies antes que barras.** Lienzo discreto, tarjetas blancas o de tinta, bordes finos y
  sombras suaves. Sin paneles saturados compitiendo con los datos.
- **Táctil primero.** Ionic aporta los controles y sus gestos; en dispositivos con
  `@media (pointer: coarse)` los controles miden al menos 44×44 px, 48 px es el objetivo de producto
  y 56 px el grande del TPV. No se sustituyen por botones HTML si Ionic ya los cubre.
- **Personal sin perder identidad.** Claro, oscuro o sistema y paleta global o personal componen
  libremente. El modo de contraste `aa` está disponible cuando el sólido de marca no alcanza AA.
- **Sin sorpresas.** Una página nueva reutiliza primitivas; no inventa otro radio, otra sombra u
  otro significado para un color.

## 2. Logotipo

El símbolo es el hub central azul con ocho módulos rojos, verdes y amarillos. Se implementa una sola
vez en `src/shell/theme/erplora-logo.css` mediante `.erp-logo`; el lockup añade `.erp-wordmark` en minúsculas.

- El centro es siempre el azul de marca, `--ep-primary-brand`, en todas las paletas y en los dos modos,
  como en el logotipo dibujado; los módulos conservan sus colores de marca.
- Tamaños: `xs` 16 px, `sm` 32 px, `md` 56 px, `lg` 96 px y `xl` 144 px.
- Reserva espacio suficiente para que el símbolo no toque texto ni bordes. No rotarlo, deformarlo,
  cambiar el orden de los módulos, añadir gradientes ni reconstruirlo con SVG sueltos.
- `.mono` usa una sola tinta para impresión o reproducción monocroma. No cambiar el caso del
  wordmark ni usarlo como sustituto del título de una página.

## 3. Color

### Reglas

- `--ion-color-primary`: acento y acción principal. No usarlo para grandes fondos de contenido.
- `--ion-color-success`: completado o correcto; `--ion-color-warning`: requiere atención;
  `--ion-color-danger`: error o acción destructiva; `--ion-color-secondary`: apoyo, nunca otro
  significado de estado. El color siempre va acompañado de texto, icono o forma.
- Texto normal: `--ion-text-color`; secundario: `--ep-text-muted`; fondos: `--ion-background-color`;
  superficies: `--ion-card-background`; separadores: `--ep-border`.
- Sobre tintes usar los pares `--ep-<estado>-tint` y `--ep-<estado>-text`. En una paleta opcional el
  tinte y el texto de primario se derivan de su propio color, nunca vuelven al azul ERPlora.
- Los valores hexadecimales viven en el catálogo y en las hojas de tema. Fuera de ellas, un token
  primario escrito a mano, como respaldo (`var(--ion-color-primary, …)`) o declarado
  (`--ep-primary: …` en una hoja propia), repite un valor del tema en claro, en oscuro o con el contraste
  `aa`, y nunca es otro azul; tampoco se escribe en ningún sitio un azul que el tema ya no usa.
  `offBrandBlues` de `@erplora/ui/testing` lo comprueba en la librería, el Hub y el SaaS. Logos, imágenes,
  gráficos categóricos y documentos impresos conservan sus colores funcionales documentados.

### Azul de marca

El azul de marca es el del logotipo, `#0091ce` (`BRAND_BLUE` en `src/shell/brandbook.ts`). Todos los
azules del tema ERPlora salen de él con estas reglas, y `src/shell/theme/brand-blue.test.ts` lo comprueba:

| Variante | Valor | Cómo se obtiene |
|---|---|---|
| Primario claro | `#0091ce` | El azul de marca tal cual |
| Pulsado (`-shade`) y hover (`-tint`) | `#0080b5` · `#1a9cd3` | 12 % de negro y 10 % de blanco, como el generador de colores de Ionic; igual en las demás variantes |
| Primario oscuro | `#0093d1` | El azul de marca aclarado, con su tono y su saturación, hasta el primer punto de luminosidad en que la tinta oscura `#0b0c0e` se lee a 4,5:1 sobre él, sobre el pulsado y sobre el hover |
| Accesible (`--ep-primary-accessible`, contraste `aa`) | `#006f9e` | El azul de marca oscurecido hasta el primer punto en que el blanco se lee a 4,5:1 sobre él, sobre el pulsado y sobre el hover |
| Tinte del primario (`--ep-primary-tint`) | `#e0f2f9` · `#132935` | 12 % del primario sobre la tarjeta en claro y 14 % en oscuro |

El texto blanco sobre el azul de marca se lee a 3,53:1; por eso el panel usa el contraste `aa`. El azul
de marca solo cambia si cambia el logotipo, y entonces las variantes se recalculan con estas reglas.

### Paletas

Cada celda muestra **primario claro / primario oscuro**. El lienzo y la tinta también cambian según
el modo; sus valores exactos están en `src/shell/brandbook.ts` y se comprueban contra el CSS.

| ID | Nombre y carácter | Primario claro | Primario oscuro |
|---|---|---|---|
| `erplora` | Azul de plataforma, neutro | `#0091ce` | `#0093d1` |
| `terracotta` | Cálido, artesanal | `#E8552A` | `#E8552A` |
| `corporate` | Sobrio, empresarial | `#0F3F9C` | `#176EC8` |
| `minimal` | Monocromo, editorial | `#111111` | `#FAFAFA` |
| `forest` | Natural, terroso | `#1F542A` | `#3B874A` |
| `ocean` | Tecnológico, cian | `#008CBD` | `#00B1DA` |
| `violet` | Creativo, violeta | `#742AD9` | `#7F3BE7` |

### Semántica base

| Token | Valor claro | Uso |
|---|---|---|
| `--ion-color-secondary` | `#6366f1` | Apoyo e información secundaria |
| `--ion-color-success` | `#23944e` | Correcto, activo, completado |
| `--ion-color-warning` | `#e8a912` | Aviso; texto oscuro sobre el sólido |
| `--ion-color-danger` | `#d6404f` | Error, borrado o riesgo |
| `--ion-color-medium` | `#6b7280` | Información neutra y etiquetas |
| `--ep-primary-accessible` | `#006f9e` | Azul sólido AA sobre blanco |

### Colores de datos

Seis series, `--ep-data-1` a `--ep-data-6`, para la tarjeta de cifra (`StatCard`) y los gráficos. Una
medida lleva siempre la misma serie: Ventas 1, Tickets 2, Ticket medio 3, Mesas 4, Clientes 5 e
Inventario 6.

| Serie | Claro | Oscuro | Uso |
|---|---|---|---|
| `--ep-data-1` | primario de la paleta | primario de la paleta | Ventas, la medida principal |
| `--ep-data-2` | `#c65f24` | `#ff9a62` | Naranja quemado, no el ámbar de aviso |
| `--ep-data-3` | `#6d55c7` | `#b5a3ff` | Violeta |
| `--ep-data-4` | `#087f8c` | `#45d0d8` | Turquesa, no el verde de éxito |
| `--ep-data-5` | `#a83d72` | `#f08ab7` | Baya |
| `--ep-data-6` | `#5c6b7a` | `#aebccc` | Pizarra |

- Cada serie trae los extremos de su degradado, `--ep-data-N-from` y `--ep-data-N-to`, y el degradado,
  `--ep-data-N-gradient`, donde el texto blanco (`--ep-data-on-gradient`) llega a 4,5:1 y un icono blanco
  a 3:1 en todas las paletas y en los dos modos. La serie 1 oscurece el primario; en Minimal oscuro,
  cuyo primario es blanco, su degradado es grafito.
- El color de datos dice qué medida es, no cómo va: un estado (agotado, descuadre) va aparte, con texto
  e icono, y nunca cambia el tono de la cifra. En `StatCard` es su `status`, un `StatusPill` de éxito,
  atención o peligro en la fila de abajo, en lugar de la tendencia.
- Más de seis categorías se agrupan; no se añaden colores.
- En los gráficos (`BarChart`, `LineChart`, `BarList` y la minigráfica de `StatCard`, hoja
  `charts.css`), cada serie pinta sus barras o líneas a 3:1 o más sobre la tarjeta en todas las paletas y
  modos. Con dos series o más el color nunca va solo: cada serie tiene su forma (barra rellena, con
  contorno o discontinua; línea continua, discontinua o punteada) y una leyenda las nombra. Ejes,
  etiquetas, leyenda y pie van en el texto atenuado del tema, nunca en el color de la serie. Cada gráfico
  lleva su descripción en texto y la tabla con los mismos valores para el lector de pantalla.

## 4. Tipografía y números

- **Hub y shell de producto:** `system-ui`, `-apple-system`, `Segoe UI`, Roboto, sans-serif. No se
  promete una tipografía que no esté servida localmente; el Hub puede funcionar sin red.
- **SaaS y web pública:** IBM Plex Sans, servida como recurso propio, con la misma pila de sistema
  como fallback. La diferencia de fuente no cambia medidas ni jerarquía.
- Títulos: peso 600–700 y tracking ligeramente negativo. Texto: 1rem; ayuda y metadatos: 0.875rem;
  etiquetas pequeñas: 0.72–0.75rem. No bajar de 11 px en navegación compacta.
- Importes, cantidades y KPIs usan cifras tabulares. Monoespaciada solo para código, identificadores
  técnicos o contenido que deba alinearse carácter a carácter.
- No usar mayúsculas para botones. Los rótulos de sección pueden usarlas solo como variante
  tipográfica puntual, con tamaño y contraste suficientes.

## 5. Geometría, elevación y movimiento

| Concepto | Token | Valor |
|---|---|---|
| Radio normal | `--ep-radius` | 14 px |
| Controles | `--ep-radius-sm` | 10 px |
| Avisos en línea | `--ep-radius-md` | 12 px |
| Tarjetas grandes | `--ep-radius-lg` | 16 px |
| Píldoras | `--ep-radius-pill` | 999 px |
| Elevación de superficie | `--ep-shadow-xs`, `--ep-shadow-sm` | Fina y corta |
| Elemento flotante | `--ep-shadow-pop`, `--ep-shadow-modal` | Más profunda, según capa |
| Transición | `--ep-transition` | 150 ms, suave |
| Pulsación | `--ep-press-scale` | 0.98 |
| Foco | `--ep-focus-ring` | Anillo del primario al 24 % |
| Cristal (superficies flotantes) | `--ep-glass-bg`, `--ep-glass-backdrop`, `--ep-glass-border`, `--ep-glass-highlight` | Fondo del tema translúcido, desenfoque de 20 px y saturación del 180 %, borde de luz |
| Sombra flotante | `--ep-shadow-float` | Dos capas: corta y nítida, larga y difusa |
| Resorte | `--ep-spring`, `--ep-ease-out` | Entradas con un leve rebase; salidas cortas |

La animación comunica respuesta, no entretiene. `prefers-reduced-motion` elimina desplazamientos y
transiciones no esenciales. No usar glass o gradientes como fondo general de una pantalla de trabajo.

El cristal (`theme/glass.css`, clase `.ep-glass`) es solo para lo que flota sobre la pantalla: hoy los
avisos breves; el menú lateral, la barra superior y las tarjetas siguen sólidos. Apagado es el mismo
diseño en opaco: con la clase `ep-opaque` en `<html>` (`setThemeTransparency(false)`), cuando el
sistema pide menos transparencia y en un navegador sin `backdrop-filter`. El radio del desenfoque no se
anima nunca, y nada por encima de una superficie de cristal anima `opacity` ni lleva `filter`: el
cristal entra y sale con `transform`, y mientras se funde deja de ser cristal.

## 6. Componentes

- **Botones:** `ion-button`, radio de controles, sin sombra ni mayúsculas. Una acción primaria por
  zona; iconos de `HubIcon` y texto claro. Un botón con solo icono conserva nombre accesible y tooltip.
- **Tarjetas:** `ion-card` o `.ep-surface` para contenido no Ionic. Borde, fondo de tarjeta y sombra
  de tema. `.ep-clickable` solo si toda la superficie ejecuta una acción.
- **Iconos tonales:** `.ep-icon-tile`, con `--ep-primary-tint` y `--ep-primary-text`; `--sm` para
  encabezados compactos. No usar cuadrados saturados salvo que el icono sea la propia acción primaria.
- **Tablas y listados:** `DataTable` de `@erplora/ui`; no crear una tabla paralela por página. Sus
  controles de paginación, selección, filtros y densidad son Ionic.
- **Formularios:** controles Ionic, etiquetas persistentes y errores junto al campo. `fill="outline"`
  siempre con `mode="md"`; los formularios no pierden sus valores al cambiar tamaño u orientación.
- **Estados y avisos:** `StatusPill` e `InlineFeedback`; texto explícito y pares de tinte accesibles.
- **Avisos breves (toasts):** se piden con `toastSuccess`, `toastError`, `toastInfo` o `toastWarning`
  y los pinta una sola pila del shell (`ToastStack`): una píldora de cristal oscuro (clara en tema
  oscuro), abajo en el centro sobre la barra inferior, o arriba con `position: 'top'`. Con una
  ventana abierta que llega al pie de la pantalla (la hoja de un formulario en el móvil, una hoja de
  acciones), la pila de abajo se coloca sobre sus botones, como el snackbar de Material sobre una
  barra inferior; con el asistente acoplado, se centra en la pantalla de al lado. Tres visibles por
  borde como mucho, y el aviso nuevo siempre sale delante al momento: deja su sitio el más antiguo
  que se va solo (con tiempo y sin acción), primero uno que no sea de error. Si los tres son fijos o
  tienen acción, un error ocupa el sitio del más antiguo que no sea de error (o del más antiguo), que
  vuelve a la cola con el tiempo que le quedaba; cualquier otro aviso espera su turno. Un aviso que
  no es de error nunca hace salir a uno de error, y al quedar un sitio libre entra antes el error que
  espera. Con el ratón, el foco o un toque la pila se despliega y su tiempo se para, pero los avisos
  nuevos siguen entrando. Se cierran deslizándolos, con `Esc` o con su botón de cerrar (los fijos y
  los de error).
- **Diálogos y hojas:** Ionic y `FormModal`; elevación `--ep-shadow-modal`, fondo de la paleta y foco
  devuelto al disparador al cerrar.

## 7. Responsive y accesibilidad

- Móvil, tablet y escritorio se diseñan juntos. La tablet es el dispositivo principal del TPV.
- En móvil la navegación se agrupa; las listas son la misma tabla, que esconde columnas y las enseña al
  abrir la fila; no se eliminan acciones.
- Sin desplazamiento horizontal de página. Los scrollers especializados se anuncian y no capturan la
  página entera. Los textos largos parten entre palabras y las acciones no se cortan.
- Controles de al menos 44×44 px con `@media (pointer: coarse)` y objetivo de 48 px en producto;
  foco visible, lector de pantalla, teclado y gestos Ionic. Un botón de solo icono mide al menos
  36×36 px con ratón y 44×44 px en pantalla táctil o en el teléfono (hasta 640 px), en `brand.css`.
- Texto normal AA ≥ 4.5:1; texto grande y componentes ≥ 3:1. El modo de marca conserva su color, y
  `data-ep-contrast="aa"` cambia a los sólidos accesibles cuando se necesita.
- La pantalla respeta safe areas, zoom, orientación y reducción de movimiento.

## 8. Cómo aplicarlo

1. Importar la shell de `@erplora/ui` en la SPA; en la web pública, cargar `variables.css`,
   `palettes.css` y `brand.css` antes de los estilos de página.
2. Elegir primero un componente de `@erplora/ui/components` o uno Ionic. Usar Tailwind para layout y
  espaciado, no para reconstruir el control.
3. Usar tokens `--ion-*` para color y `--ep-*` para geometría. Nuevos valores globales entran primero
   en el tema, con su traducción a oscuro y sus pruebas de contraste.
4. No introducir selectores de marca específicos de una página en `brand.css`. Las excepciones de
   contenido (gráficos, imágenes, impresión) se justifican junto al componente.
5. Revisar claro y oscuro, al menos la paleta ERPlora y una opcional, en 390, 834 y 1440 px, con
   teclado y tacto. Los tests de `brandbook.test.ts` y `theme-css.test.ts` deben quedar verdes.
