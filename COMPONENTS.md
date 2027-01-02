# Catálogo de componentes de `@erplora/ui`

Antes de maquetar nada en una pantalla del Hub o del panel del SaaS, se busca aquí. Cada entrada dice cómo se importa,
para qué sirve, cuándo usarla y cuándo no, su API principal y sobre qué componentes de Ionic se apoya. El detalle está
en la cabecera, los tipos y los tests de cada componente.

`src/component-catalog.test.ts` exige una entrada `` ### `Nombre` `` por cada componente que exportan
`@erplora/ui/components` y `@erplora/ui/shell`, y falla si una entrada nombra algo que ya no se exporta: quien añade,
renombra o quita un componente actualiza este fichero en el mismo cambio.

## Necesito… → uso…

- una lista de registros con búsqueda, filtros, orden, páginas y acciones → `DataTable`
- las páginas, la búsqueda, el orden y las filas vivas de una lista paginada en el servidor → `useServerTable` y
  `useLiveList`, con `tablePaging` para la `DataTable` y la tabla en su `table` (su «Descargar» y su «Analizar»); una
  lista entera → `useLiveAllRows`
- tarjetas hermanas cuyas secciones se alinean entre columnas → `AlignedCardGrid`
- una lista de puntos larga que se pliega → `CollapsibleChecklist`
- un formulario corto en un diálogo → `FormModal`
- los campos de una ficha sencilla (un alta o una edición de pocos campos) sacados del modelo de su operación en el
  servidor: su orden, su etiqueta, sus obligatorios, sus límites y sus opciones → `OperationFields` dentro de `FormModal`;
  en un formulario con maquetación propia, solo sus reglas → `useOperationForm` (`rules`)
- guardar una página de ajustes / un número de ajustes → `SettingsFormFooter` / `SettingsNumberField`
- elegir uno entre muchos, o buscarlo en el servidor → `Combo`
- marcar los alérgenos que lleva un plato o producto / decirlos debajo de su nombre → `AllergenSelect` / `AllergenRow`
- escribir un importe / un color / subir una imagen → `MoneyInput` / `ColorInput` / `ImageUpload`
- adjuntar, subir o importar un fichero desde un botón de la pantalla → `FilePicker`, nunca un `<input type="file">`
  propio
- escribir una cifra que no es dinero (un porcentaje, una cantidad; con `whole`, un número entero: minutos, plazas, un orden; con `thousands`, una cifra que puede ser grande: una superficie, unas existencias; con `signed`, una que puede ser negativa: una coordenada) → `DecimalInput`; nunca un campo `type="number"`, que tira la coma
- una dirección para copiar y compartir, con su botón de copiar → `CopyField`
- abrir un registro con su propia dirección, en su página o en una ventana sobre la lista, con «Copiar enlace» → la
  ruta del registro, o `v-model:record` de `DataTable` con su `FormModal` (`copyLink`), que lleva `useRecordWindow`; el
  botón, `CopyLinkButton`
- enseñar un papel en una ventana antes de imprimirlo o descargarlo (el tique de una venta, la tarjeta de un QR en
  A4), con su ✕ y los botones al pie → `PaperModal`
- cuántos de algo (− n +) → `QuantityStepper`
- decir, junto a un formulario o un chat público, quién usa los datos de la persona, con el enlace a la política de
  privacidad → `PrivacyNotice`
- un formulario público protegido por reCAPTCHA → sin componente: `useRecaptcha(siteKey)` de `@erplora/ui/sdk` carga
  el script de Google al mostrarse el formulario y `recaptchaToken(siteKey, action)` da el token al enviar; el único
  aviso es la insignia que Google pinta en la esquina, sin texto nuestro, y se ve mientras hay un formulario protegido
  en pantalla (al salir a otra pantalla sin recargar se oculta); si el último botón del formulario o una barra fija
  acabarían debajo de la insignia, se deja debajo de ellos el hueco `--ep-recaptcha-badge-room`
- poner una lista entera en orden arrastrando o con subir/bajar → `ReorderList`
- recibir los ficheros que se arrastran desde el ordenador: en una pantalla con lista → `fileDrop` de `DataTable`; en otra
  pantalla → `useFileDrop` con `FileDropOverlay`
- elegir de un toque una entre unas pocas opciones (una duración, una hora libre, una propina) → `ChoiceGroup` con sus
  `ChoiceButton`
- elegir un día / una hora / un día y una hora juntos → `DateField` / `TimeField` / `DateTimeField`
- decir cuándo abre y cuándo cierra un negocio, un tramo tras otro → `OpenHours`
- enseñar un importe, una fecha, una hora del reloj, una zona horaria, una cantidad (con su unidad) o un porcentaje →
  `formatMoney`, `formatDateTime`, `formatTimeOfDay`, `formatTimeZone`, `formatQuantity` (`quantityWithUnit`), `formatPercent`
- un texto ya traducido que lleva dentro el número de un documento («Factura FACT-2026-000001») → `TextWithCodes`
- cómo se parte, encoge o recorta un texto → las clases `ep-text-*` (ver «Texto: cómo se parte, encoge y recorta»)
- decir que no hay datos → `EmptyState`
- confirmar algo que la persona acaba de hacer → `toastSuccess`, `toastError`…
- un aviso que solo tiene sentido junto a lo que afecta (un error de carga, el rechazo de un formulario) → `InlineFeedback`
- saber si el dispositivo tiene red, para avisar en cuanto la pierde → `useOnline`
- que el dispositivo recuerde un ajuste suyo para quien lo use (el tamaño de la interfaz, el menú lateral recogido), no la cuenta →
  `readDeviceSetting` / `writeDeviceSetting`
- un aviso que exige una acción y sigue siendo verdad hasta que se resuelve → el centro de avisos del shell
  (`createShell({ actionNotices })`, `useActionCenter`), nunca un toast ni una caja suelta en la página
- que una pantalla suene cuando llega algo (una comanda nueva en Cocina, un mensaje nuevo en el Chat) → `Chime`
- pedir confirmación antes de algo irreversible → `useConfirm` (o `ConfirmDialog`)
- que una pantalla con cambios sin guardar pregunte antes de salir de ella → `useUnsavedScreen` (`useSettingsForm` ya lo hace)
- que el navegador pregunte antes de irse de la página, y nada más → `useAskBeforeUnload`
- el estado de un registro en una etiqueta de color → `StatusPill`
- cuánto se ha gastado de un límite / una cifra de uso → `UsageMeter` / `UsageCounter`
- una cifra de Inicio, de un informe o de una app (ventas de hoy, tickets), con tendencia, estado, minigráfica o destino →
  `StatCard`, en una fila `ep-stat-grid`; la franja de cifras sobre una lista, en la que tocar una cifra filtra la lista →
  `StatStrip`
- un gráfico: valores por día u hora en barras / en líneas / un ranking de nombres con su barra → `BarChart` /
  `LineChart` / `BarList`
- informar de un problema sin salir de la app → `ReportProblemModal`
- la persona / un icono → `UserAvatar` / `HubIcon`
- el marco de una pantalla (barra superior, Atrás, acciones, pestañas) → `AppPage`
- de 2 a 5 listas hermanas del mismo asunto en una pantalla, una cada vez y con la vista en la dirección (`?view=`) →
  `ViewTabs` con `useViewQuery`
- las acciones de una pantalla en la barra → el slot `actions` de `AppPage`; en una pantalla estrecha (el teléfono, o
  la tableta con el panel del asistente abierto) van al «⋮» único de la barra, nunca a un botón de «más» propio
- un botón de acción cuyo icono se entiende solo, esté donde esté (una fila, la barra, una tecla del TPV, un
  formulario, un diálogo, un aviso) → solo el icono, con su etiqueta como nombre accesible y como título (ver «Botones
  de acción»)
- algo que solo se enseña en la web (lo que vende) → `WebOnly` / `v-web-only`
- una comanda, en la cocina o en el TPV → las clases `ep-order-ticket` y `ep-order-board` (ver «Clases de la comanda»); el
  componente es de cada app
- el plano de mesas: el plano / el teléfono / la carga / el resumen de la zona / las zonas → `FloorTile` /
  `FloorCards` / `FloorSkeleton` / `FloorSummary` / `FloorZoneTabs`; una mesa dibujada fuera del plano → `TableGlyph`;
  mantener pulsada una pieza para abrir sus acciones → `useLongPress`;
  de quién es el grupo que se sienta en una mesa Reservada → `FloorPartyChoice`
- un código QR en un papel que se imprime (el de VeriFactu de un tique o de una factura) → `PaperQrImage`
- un vídeo de YouTube que no pide nada a Google hasta pulsarlo → `YouTubeEmbed`
- el chat del asistente → `AssistantPanel`, `AssistantButton`, `AssistantEmpty`; lo que una pantalla abierta ofrece hacer
  al asistente → `useAssistantPageTools`; lo que la pantalla tiene abierto, dicho arriba del panel →
  `useAssistantPageContext`; abrirlo en el modo del servidor o en el del navegador → `AssistantButton` con `mode`; lo que el panel enseña bajo la respuesta de una herramienta de pantalla (un recibo con
  enlaces, «Ver el borrador» en el teléfono) → `pageReply`; una pantalla con su propia conversación con el asistente,
  aparte de la del panel (el cuaderno de un informe) → `usePageAssistant`; un texto en Markdown que enlaza a
  pantallas de la app → `AssistantMarkdown`
- la conversación de un cliente con el soporte de ERPlora o con un negocio (su chat), vista por el cliente o por el
  equipo que le contesta → `SupportChat`; un hilo de mensajes que pinta la propia pantalla y se abre por el último →
  `useThreadScroll`
- en una bandeja de conversaciones (la de WhatsApp, la de correo): a quién está asignada / su estado / una nota interna
  en el hilo / la pestaña para escribirla → `InboxAssignee` / `InboxStatusChoice` / `InboxNote` / `InboxNoteForm`; el
  redactor al pie del hilo / su «Enviar más tarde» / de quién es el borrador o quién está escribiendo →
  `InboxComposer` / `SendLaterButton` / `InboxDraftLine`; cambiar la hora de lo ya programado → `SendLaterDialog`; sus filtros son los de `DataTable` (`filters`,
  `filterFields`), que en el teléfono salen en una hoja
- que las listas de un texto (los pasos de una guía, unos puntos) enseñen su número o su viñeta → la clase
  `ep-prose` en el contenedor del texto

## Botones de acción

Un botón de acción cuyo icono se entiende solo no lleva texto visible, esté donde esté: filas y tarjetas, cabeceras,
barras de herramientas, teclas del TPV, formularios, diálogos y avisos. El icono es el botón; su etiqueta va como nombre
accesible (`aria-label`) y como título al pasar el ratón (`title`). El criterio es el icono, no el sitio: cobrar, en el
TPV, no lleva «Cobrar».

- **Un dato no es etiqueta:** un importe o un contador se sigue viendo junto al icono (la tecla de cobro enseña su icono
  y el importe, sin «Cobrar»).
- **Solo lleva texto visible** el botón que no tiene un icono que se entienda solo («Guardar», «Cancelar», «Ver
  planes», «Reintentar»).
- **Las opciones de un menú** (el «⋮» de una fila o de la barra, un desplegable) llevan icono y texto.
- **No son botones de acción** las baldosas de «Mis apps» y las de producto, servicio y menú del TPV.
- **Cómo se pinta:** en `DataTable`, una acción con `icon` ya sale así (ver «Acciones de fila»); fuera de él, un
  `ion-button` con `HubIcon` en `slot="icon-only"` y la etiqueta en su `aria-label` y su `title`.
  Vale para todo lo que se pulsa, también un `button` o un enlace con solo un icono, un `ion-segment-button` y lo que
  Ionic pinta como icono (`ion-menu-button`, `ion-back-button` sin texto). Lo comprueba en los componentes de la librería
  `src/a11y.test.ts`, y el Hub y el SaaS lo comprueban en los suyos con `untitledIconButtons` de `@erplora/ui/testing`.
- **Mientras su orden va en camino**, el botón se apaga (`:disabled` con el `pending` de `useCommand`) y lleva una rueda
  (`ion-spinner` en `slot="start"`): un segundo toque no la vuelve a mandar. `createShell` hace que un `ion-button`
  apagado no reciba ningún toque desde ese mismo momento, como un `<button disabled>`, aunque Ionic aún no lo haya
  pintado apagado. Si al acabar la orden se abre otra pantalla con lo que hizo, el botón sigue apagado hasta entonces.
- **Un doble toque es un solo toque** en un botón que pone en marcha una acción: el que se apaga al tocarlo, toda
  acción de una fila de `DataTable`, aunque la página la deje encendida, el que en ese toque manda una orden al servidor
  (toda petición que no es GET de `createApiClient`, también por `useCommand`), aunque la página no lo apague mientras
  va, y el que en ese toque empieza a traer o a guardar un fichero, que sigue encendido mientras llega: `fetchFile` lo
  dice sola, y la página que guarda el fichero por su cuenta llama a `tapStartedAnAction()` de `@erplora/ui/shell` al
  empezar. Dicho así vale también para un enlace o un
  `<button>` sin Ionic (el adjunto de un mensaje). `createShell` para el toque que repite a otro
  sobre el mismo botón antes de que pase un doble toque (500 ms, `DOUBLE_TAP_MS`) contado desde que el dedo tocó, no
  desde que la página lo atiende: una tableta ocupada con la acción atiende el segundo toque cuando la acción ya acabó
  y el botón vuelve a estar encendido (`src/shell/boot/ionic-disabled-click.ts`). Un botón cuyo toque solo lee (la
  página siguiente) recibe todos los toques, por rápidos que sean. También el control que se toca seguido a propósito,
  aunque su toque mande una orden: un `QuantityStepper`, que si la página lo apaga mientras guarda la cantidad que pidió
  sigue con su «−» y su «+» encendidos y contando, porque quien toca dos veces «+» quiere dos más, y el que lo dice con
  el atributo `data-counts-taps`, en él o en lo que lo contiene (una baldosa del TPV: cada toque añade el producto otra
  vez).
- **Un toque repetido que llega al servidor** (un botón que no se apaga, o un segundo toque entre la respuesta y la lista
  en vivo que ya enseña el cambio) no dice que la acción falló: si el servidor rechaza como conflicto (409) la misma
  orden, con la misma dirección y el mismo cuerpo, mientras la primera va de camino o hasta 1 s después de que saliera
  bien, el SDK contesta lo que contestó la primera (`src/sdk/repeated-command.ts`, en `createApiClient`). Una orden
  repetida que el servidor acepta (añadir la misma línea dos veces) conserva su respuesta, y cualquier otra negativa
  es de quien la pidió.
- **El toque que repite otro no cae en lo que la pantalla puso debajo del dedo.** Una tableta repite a menudo un toque
  unos 0,15 s después y en el mismo sitio; si el primero cambió lo que hay debajo (una hoja que se encoge deja su fondo,
  una lista sube la fila siguiente, el mismo botón pasa a decir otra cosa), `createShell` para el segundo cuando llega
  antes de que pase un doble toque (500 ms, `DOUBLE_TAP_MS`, contados desde que el dedo tocó), a 25 px o menos
  (`DOUBLE_TAP_SLOP`), y cae en otro control que el primero, el que el toque enfocaría, o en el mismo con otro nombre,
  otro título u otro texto (`src/shell/boot/ghost-clicks.ts`): una confirmación que pide pulsar otra vez («Cerrar
  sesión» que pasa a «Cerrar de todos modos», una papelera que pasa a «Toca otra vez para eliminar») solo se confirma
  con un toque propio, pasado el doble toque. Con el ratón o el lápiz, que no repiten un clic solos, pesa igual el
  segundo clic de un doble clic tal como lo cuenta el navegador (`detail`, con la velocidad de doble clic de cada
  persona): un doble clic en la papelera solo la arma, y un clic suelto después la confirma por pronto que llegue. Los
  clics del teclado no se tocan nunca. El toque repetido sobre el mismo control
  que sigue diciendo lo mismo pasa siempre: dos toques a una baldosa del TPV o al «+» de un `QuantityStepper` cuentan
  dos. Un control que se toca seguido a propósito y lleva la cuenta en su propia cara (una opción que se repite, de
  «Queso» a «Queso × 1» y «Queso × 2») lo dice con el atributo `data-counts-taps`, en él o en lo que lo contiene,
  como `needsclick` en FastClick: el toque repetido sobre él cuenta aunque haya cambiado su texto, y el que cae en otro
  control sigue sin llegar.
  El clic que un `<label>` pasa a su campo (una casilla, un selector de archivo) llega con la hora del toque que lo
  hizo: es el mismo toque y pasa.
- **Una ventana que se está cerrando no recibe toques.** Ionic deja en pantalla la ventana, el menú o el aviso que
  cierra mientras se desliza, y su contenido sigue recibiendo toques; una tableta ocupada con lo que hizo el primer
  toque atiende el segundo antes de que la ventana se mueva, y llegaba al mismo botón: «Añadir» de una ficha que la
  cierra sin mandar nada (un plato en la página de la mesa) lo añadía dos veces. Desde que Ionic empieza a cerrarla
  (`willDismiss`) hasta que se va (`didDismiss`) o se vuelve a abrir (`willPresent`), `createShell` para todo toque
  dentro de ella antes de que lo vea nadie (`src/shell/boot/closing-overlays.ts`), en cualquier pantalla, también en
  las que el negocio da a sus clientes sin sesión.
- **En un teléfono o una tableta, la app ocupa lo que deja el teclado.** En el iPhone, el iPad y Chrome de Android el
  teclado tapa la parte de abajo de la página en vez de encogerla: mientras está fuera, `ion-app` mide lo que queda a la
  vista (`visualViewport`), como hace el plugin de teclado de Capacitor en una app de iOS con `resize: 'ionic'`. En la
  app de Android encoge la ventana, y la app con ella. En los dos casos el campo con el cursor se desplaza a la vista
  dentro de su caja, con su etiqueta, también en un panel que se desplaza dentro de la página, y al cerrarse el teclado
  la pantalla vuelve entera aunque el campo conserve el cursor (`src/shell/boot/keyboard-fit.ts`). `createShell` deja
  fuera la ayuda de Ionic con el teclado (`scrollAssist`): cuenta con uno de 290 px, guarda ese sitio bajo la página
  hasta que el campo suelta el cursor y solo desplaza la página. Ninguna pantalla tiene que hacer nada.
  Una pieza que coloca algo contando desde el borde de abajo lo cuenta desde la app (`appFrame`,
  `src/shell/app-frame.ts`, interna) y no desde la ventana, que en un navegador con el teclado abierto sigue
  midiendo la pantalla entera: la lista del `Combo` y los avisos de abajo lo hacen así.

### `vNativeAria`
`import { vNativeAria } from '@erplora/ui/shell'`
- **Para qué sirve:** que un lector de pantalla oiga el estado de un botón de Ionic que cambia con la pantalla abierta (abierto o cerrado, la página actual, no disponible) y el nombre de ahora de un botón que no lo sigue (el total del carrito, «Atrás» traducido cuando las traducciones llegan después de pintarse la barra, las entradas del menú lateral tras cambiar el idioma sin recargar). Ionic pasa los `aria-*` de su elemento al botón que pinta dentro solo una vez, al cargarse, y después solo sigue el nombre, `aria-checked` y `aria-pressed` de `ion-button`; `ion-back-button`, `ion-menu-button` e `ion-fab-button` no siguen ninguno, tampoco su nombre, y `ion-item`, `ion-card`, `ion-segment-button` e `ion-tab-button` solo pasan su nombre, una vez. La directiva deja esos `aria-*` en el botón o el enlace interno cada vez que cambian.
- **Úsalo cuando** un `ion-button`, `ion-back-button`, `ion-menu-button`, `ion-fab-button` o un `ion-card` con `button` lleva un estado que cambia: `v-native-aria="{ 'aria-expanded': String(open) }"`, `{ 'aria-current': here ? 'page' : undefined }`; y un `ion-back-button`, `ion-menu-button`, `ion-fab-button`, `ion-item`, `ion-card`, `ion-segment-button` o `ion-tab-button` también su nombre, porque solo lo toman al cargarse: `v-native-aria="{ 'aria-label': t('topbar.back') }"` en lugar de `:aria-label`, con el `title` enlazado como siempre. En general, todo `aria-*` enlazado que Ionic no sigue va por la directiva; uno fijo se escribe tal cual. Los demás `aria-*` de un `ion-item` (`aria-current`, `aria-disabled`) se quedan en el elemento, donde Ionic no los toca: van enlazados.
- **No lo uses cuando** el botón está desactivado de verdad → `disabled`, que Ionic ya refleja dentro y fuera; el estado no cambia → el atributo escrito tal cual (`aria-haspopup="true"`); es `aria-pressed`, `aria-checked` o el nombre de un `ion-button` → el atributo enlazado, que Ionic sigue.
- **API:** el valor es un objeto con los `aria-*` (`NativeAria`); `undefined`, o quitar la clave, lo quita del botón. Mientras Ionic no ha cargado el elemento, el estado espera en él y Ionic lo recoge al cargarse.
- **Lo comprueba** `src/a11y.test.ts`: una plantilla de la librería que enlaza un `aria-*` (un estado como `aria-expanded`, un nombre, cualquiera) en un botón de Ionic que no lo sigue falla. Qué botones lo copian una sola vez (todos sus `aria-*` o solo su nombre) y qué siguen después se lee del propio Ionic (`ionicButtons`). Las apps pasan la misma comprobación a sus plantillas con `staleIonicAria` de `@erplora/ui/testing` (cada hallazgo, con su línea, su etiqueta y su `aria-*`). La comprobación de los botones de solo icono (`untitledIconButtons`) cuenta como nombre el que llega por la directiva.
- **Ionic:** `ion-button`, `ion-back-button`, `ion-menu-button`, `ion-fab-button`, `ion-item`, `ion-card`, `ion-segment-button`, `ion-tab-button`.
- **Los nombres que Ionic escribe en inglés** para un lector de pantalla (el botón de vaciar un campo o un buscador, «reset»; las flechas, el botón del año y las columnas de `ion-datetime`; el ojo de `ion-input-password-toggle`; el asa de una hoja de `ion-modal`) los pone `createShell` en el idioma de la persona después de cada pintado, y otra vez al cambiar de idioma, también en el botón interior de un `ion-button` (`src/shell/boot/ionic-labels.ts`); el nombre que les dé la pantalla se respeta. `src/shell/boot/ionic-labels.test.ts` falla si Ionic escribe uno, fijo o en una condición, que el catálogo del shell (`ionicLabels`) no traduce. Los nombres de las casillas de `ion-input-otp` («Input 1 of 6») los compone Ionic con números y no se traducen: ninguna pantalla usa ese componente.

## Listas y tablas

### `DataTable`
`import { DataTable } from '@erplora/ui/components'`
- **Para qué sirve:** la lista de registros de una pantalla: búsqueda, filtros por columna, orden, acciones de fila, interruptor de estado y selección, en una tabla de verdad (`<table>`, con la cabecera fija, que queda por encima de lo que lleva una celda: un interruptor, un chip o un botón) en los tres tamaños, sin vista de tarjetas y sin desplazamiento de lado. Lo que cabe lo decide su propia caja (su `clientWidth`, no la ventana): las columnas que no caben salen una a una, la de mayor número de `priority` primero (sin `priority` vale 10; entre iguales sale antes la de más a la derecha), y esperan bajo su fila; si ni la última cabe sola junto al nombre, vuelven las que salieron antes y caben, la más importante primero, así que una columna demasiado ancha nunca deja la tabla solo con los nombres. La primera columna nombra la fila y no sale nunca; tampoco las acciones de fila con su «⋮»: si la tabla declara acciones, su columna está siempre, aunque ninguna fila a la vista enseñe una (la fila sin acciones deja su celda vacía), y nunca es más estrecha que su «⋮» (44 px y su relleno), así que una fila que gana o pierde acciones que caben ahí no mueve ninguna columna; sin acciones declaradas no hay columna. Lo que se cuenta es lo que se pinta, así que la tabla nunca es más ancha que su caja. El nombre cede ancho antes de que salga una columna, hasta su `minWidth` o, sin él, 8 rem (en el teléfono, 6 rem) más el icono si lo lleva. Ninguna columna, el nombre incluido, queda por debajo de lo que mide su palabra más ancha de un texto que puede partirse (el nombre, una etiqueta de estado, un slot), con lo que tiene al lado en su línea (el icono, el relleno y el punto de la etiqueta): antes sale una columna de menor prioridad que partir una palabra por dentro, así que una pantalla no declara el `minWidth` de su columna de estado. La palabra del nombre saca columnas, pero nunca la última que le queda al lado (la de menor `priority`): una tabla con solo los nombres no dice nada, así que junto a esa columna la palabra se parte por sílabas y con guion, en el idioma de la página («Distribucio- / nes»; el nombre de un fichero o un concepto del banco más ancho que la fila del teléfono, por cualquier letra). Las sílabas no se dejan al navegador, que solo las sabe donde tiene el diccionario del idioma y donde no lo tiene parte la palabra por cualquier letra: la tabla pone un guion blando en cada sílaba del nombre con los patrones de silabeo de TeX del idioma de la página (la librería `hyphen`, que carga los del español o los del inglés solo cuando una tabla los necesita), y así la palabra se parte igual, con guion, en cualquier navegador. Una palabra partida sin guion cuenta como cortada en cualquier navegador. Solo entonces lleva guiones el nombre: uno cuyas palabras caben baja de línea entre palabras. Un texto en una línea tampoco se corta con «…», porque una tableta no enseña el título que lo daría entero: una cifra (en una columna alineada a la derecha, `align: 'right'`: un importe, un recuento), un día con su hora (`cellType: 'dateTime'`) y el texto de una columna `text` sin slot propio cuentan enteros, como una palabra, y antes sale una columna de menor prioridad, que se lee entera al abrir la fila. La última columna que le queda al nombre se queda siempre: una cifra o un día con su hora, enteros, y el nombre cede su sitio; un texto, con lo que el nombre deja a su mínimo y lo que no usan sus nombres, y si ni así cabe en una línea, parte entre palabras como el nombre, nunca con «…» (solo pasa en un teléfono). Solo se acorta con «…» un texto más largo de lo que crece una columna (20 rem: una descripción, un mensaje), como la vista previa de un correo, y cuenta esos 20 rem. La segunda línea de un `amount` no cuenta, porque es lo primero que cede. Esos mínimos en `rem` se cuentan con la letra base de la página sobre la de fábrica de su plataforma, así que una lista enseña en un iPhone las mismas columnas que en un Android del mismo ancho: en el iPhone Ionic da a la página la letra del sistema (17 px con el tamaño de texto de fábrica) y ahí un `rem` vale los 16 px de Chrome; una letra más grande que elige la persona saca columnas antes (`columnRemPx`). Qué columnas caben lo deciden esos mínimos; el ancho de cada una, lo que mide su contenido: una columna de datos mide lo que su celda más ancha y su cabecera piden en una línea, entre su `minWidth` y 20 rem (el contenido de cada celda se mide entero, sin partir ni cortar, también una etiqueta de estado, un chip o un slot que llena su celda, nunca por el ancho que la columna le da, así que los anchos quedan fijos a la primera), antes de que crezca la primera, así que un valor corto no se corta con «…» habiendo sitio y, si falta, se enseñan enteros primero los más cortos. Cuando el sitio no llega, una columna cuyo contenido pide menos que su mínimo (una hora, un recuento) cede lo que no usa a la que se cortaría, el nombre incluido, y el nombre también lo cede si sus nombres son cortos, cada una en proporción a lo que le sobra y solo lo que a la otra le falta; y un texto largo pasa de sus 20 rem en el sitio que el nombre no necesita: ninguna columna se corta con «…» mientras otra es más ancha que su contenido, como en la tabla automática del navegador. Lo que sobra se lo lleva la primera columna si es la identidad (`identity`); si es otra cosa, como una fecha, se queda lo que pide su contenido y el resto se reparte entre todas en proporción a su ancho. La lista vacía, la búsqueda sin resultados y la carga fallida se pintan con `EmptyState` e `InlineFeedback`; lo que una página pone en su slot `empty` queda centrado en la tabla y, con `fill`, se desplaza dentro de ella si es más alto que su hueco.
- **Acciones de fila:** como mucho dos botones visibles por fila, de solo icono, con la etiqueta como nombre accesible y como título (ver «Botones de acción»). `showLabel` pinta también el texto y es solo para la acción cuyo icono no se entiende solo: «Abrir» y «Cobrar» no lo llevan. Una acción sin icono pinta su texto. Cada acción se nombra para el lector con la fila a la que afecta, «<acción>: <título de la fila>» («Cambiar rol: Carlos Ruiz»), con el texto que pinta la primera columna de la fila, en su botón (también su título) y en su entrada del «⋮»; el texto visible no cambia y, sin título de fila, el nombre es la etiqueta corta. `ariaLabel(row)` lo sustituye cuando el título no sirve como nombre. La fijada (`pinned`) va primero; el resto, y siempre las delicadas (`menuOnly`), van al menú «⋮» de la fila, con icono y texto, que solo aparece si le queda algo. La celda de acciones mide lo que pintan los botones de la fila que más enseña de las que están a la vista. En cualquier ancho, los botones se pliegan en el «⋮», en todas las filas, cuando así entra una columna de datos más (o una más importante, aunque sin plegar cupieran varias menores) o cuando a su lado se partiría por dentro una palabra del nombre (un nombre largo en un teléfono de 320 px, donde ya no cabe ninguna columna); la fijada (`pinned`) no se pliega nunca. Así, una fila que gana o pierde botones no cambia las columnas a la vista: si para alojarlos tendría que salir una columna, se pliegan. Donde sobra sitio, como en el escritorio, se siguen viendo los dos. Una acción desactivada (`disabled`) o en curso (`loading`) no se puede pulsar y el lector de pantalla la anuncia como desactivada; en cuanto la fila cambia y deja de estarlo, se anuncia disponible, sin recargar. Ese estado lo pone el propio `ion-button` a partir de su `disabled`: la fila no le añade `aria-disabled`, porque Ionic solo lo copia a su botón interno al crearse y se quedaría puesto.
- **Orden:** toda columna ordenable (en modo servidor, la que declara `sortable`; en el navegador, todas salvo `sortable: false`) enseña siempre en su cabecera, junto al título, la doble flecha atenuada, también en la tableta y el teléfono, donde no hay ratón que la descubra; la columna por la que se ordena enseña en su lugar su flecha en el color principal, arriba en ascendente y abajo en descendente, y su cabecera lleva `aria-sort`. Pulsar la cabecera alterna el orden. La flecha va detrás del título y, en una columna alineada a la derecha, delante, para que el título acabe donde acaban sus valores. La cabecera se mide con su flecha; si a su columna no le cabe el título entero en una línea, el título parte entre palabras, nunca dentro de una, y la flecha sigue a su lado: ninguna columna queda por debajo de lo que piden la palabra más ancha de su título y la flecha, así que antes sale una columna de menor prioridad que cortar un título. Una columna que no se ordena no lleva flecha.
- **Interruptor:** la opción `toggle` de una columna enciende o apaga la fila con un `ion-toggle` (al principio de su celda, en la fila o bajo ella), con su nombre accesible, su progreso y su motivo debajo; al moverlo emite `toggle`, y si el cambio se cancela o falla vuelve al estado real. `hidden` lo quita en una fila y deja su motivo.
- **Columnas y fila abierta:** con columnas escondidas, cada fila acaba en una flecha (un botón nativo con `aria-expanded` y `aria-controls`, nombrado «Mostrar campos ocultos: <fila>») que abre debajo una fila hija con solo esos campos, cada uno con su etiqueta y entero, en una tarjeta opaca cuya rejilla responde al ancho de su contenedor (una columna en teléfono, tres en tableta y cuatro en escritorio); el nombre parte entre palabras, nunca con puntos suspensivos, y cada celda reparte en flex todos los elementos de su slot, que encogen con ella (un envoltorio propio no la ensancha hasta su palabra más larga); una fila abierta a la vez (`v-model:expanded`, la clave de la fila o `null`). Es el tipo de tarjeta «fila abierta» y no se monta a mano. Sin columnas escondidas no hay flecha. La cabecera dice cuántas hay («+N», con su nombre «N columnas más. Abrir el selector de columnas») y abre el selector «Columnas» (también desde su botón de la barra, en todos los tamaños): «Automático» borra las elecciones, una vista previa enseña la primera fila con las columnas de la tabla, cada una del ancho de su contenido en una línea (cabeceras, valores y números de documento enteros; solo un texto más largo de lo que crece una columna, 20 rem, acaba en «…», como en la lista, y cada celda lleva el `data-column` de su columna, como las de la tabla; el nombre de la fila pasa a las líneas que necesite entre palabras y ocupa como mucho la mitad de la muestra, para que en el teléfono asome la columna siguiente, pero nunca menos que su palabra o su número de documento más ancho, que no se parten por dentro) y, si no caben en la ventana, se desplaza de lado, también con el teclado y cada columna va «En la tabla» o «Al abrir la fila» (una puesta en la tabla que no cabe en esa pantalla sigue marcada y dice «No cabe en esta pantalla: se ve al abrir la fila»); la elección de la persona manda sobre el ajuste automático (`v-model:columnChoice`, `{ clave: 'table' | 'row' }` en el orden en que eligió). Una columna con `hidden` empieza bajo la fila. El slot de celda de una columna recibe `detail` cuando se pinta bajo la fila. El ancho mínimo de una columna es `minWidth` (el único ancho; por defecto, según su `cellType`), y nunca menos que su palabra más ancha ni, en una columna de cifras, de `dateTime` o de texto, que su texto entero (un texto, hasta 20 rem). Cuando solo queda una columna de texto junto al nombre, su texto parte entre palabras y su palabra más ancha (un NIF) queda entera mientras no pida más de la mitad de la fila: el sitio lo cede el nombre.
- **Tipos de celda (`cellType`):** lo que una lista pinta a menudo lo pinta la tabla, igual en todas, sin un slot propio. Cada tipo cede a su manera cuando su columna es más estrecha que su contenido y sale entero bajo la fila abierta; entero está también en su título, en el lector de pantalla y, en una fila que no se abre al tocarla, al tocar la celda.
  - `text` (por defecto): el texto de la columna en una línea, entero (donde ocupa varias, el número de un documento no se parte por su guion mientras quepa en la línea): si no cabe, antes sale una columna de menor prioridad y, si ni así, espera bajo la fila. Es también el de un texto largo (una descripción, un error), que pasados 20 rem se acorta con «…».
  - `tags`: una etiqueta por elemento de `tags(row)` (las apps que necesita, sus impresoras), las primeras que caben y un «+N» con las que faltan; nunca menos de una.
  - `amount`: el importe que da `format` y, debajo y más suave, su dato secundario, `secondary(row)` («Devuelto 5,50 €»), que es lo primero que sale.
  - `date`: el día de `row[key]` (`AAAA-MM-DD`) en el idioma de la persona, «30 nov 2026» o, en toda la columna a la vez, «30/11/26» si no cabe. Su celda lleva la clase `data-table__cell--date`, como la de una cifra, un día con su hora o un texto lleva `data-table__cell--whole`: una comprobación de la página (la de textos cortados del Hub) sabe así que ese día no se corta nunca con «…», tenga título o no.
  - `dateTime`: un instante, `row[key]` con su día y su hora en el idioma de la persona (`formatDateTime`, «30 nov 2026, 9:05»), o lo que diga `format` (con la zona del negocio, «30 nov 2026 · 9:05»). No se corta nunca: la columna guarda el ancho de su texto entero y, si no cabe, sale antes una columna de menor prioridad o, si es ella la de menor prioridad, se lee entera bajo la fila.
  - `actions`: controles propios; tocar la celda, también entre ellos, no abre la fila.
  - En `tags` y `date`, `format` solo da el texto de la fila que no tiene etiquetas o fecha (`() => '—'`).
- **Lo que no abre la fila:** en una lista con `rowClickable`, un botón, un enlace, un interruptor, una casilla o una imagen de una celda responde por sí mismo, al tocarlo y con Intro o la barra espaciadora; el resto de la fila la abre.
- **Scroll infinito:** en el teléfono (hasta 640 px de ventana) las filas siguientes cargan al llegar al final (`ion-infinite-scroll`; en modo servidor emiten `loadMore`): no hay «Cargar más». Unas filas que no llenan la página, o que quedan con su final a la vista sin nada que desplazar, piden las siguientes solas. Otra búsqueda, otros filtros, otro orden u otro tamaño de página empiezan el final de nuevo: lo que se pidió de las filas de antes (el buscador espera un momento antes de buscar, y se puede llegar al final mientras tanto) no frena las nuevas. Dentro de un `FormModal` las filas siguientes cargan al llegar al final de la ventana, sin que la app ponga nada; en una ventana propia (`ion-modal`), la tabla va dentro de un `ion-content` o de una caja con scroll y la clase `ion-content-scroll-host`. El escritorio conserva su paginador.
- **Página vaciada (modo servidor):** si la página que enseña se queda sin filas porque se borraron en otro sitio (otro dispositivo, otra persona), o abre por una dirección vieja más allá del final, la tabla pide sola la última página que tiene filas (`pageChange`); una lista vaciada entera se queda donde está. La pantalla no escribe nada para ello.
- **Llenar la pantalla (`fill`):** la tabla ocupa el alto de su contenedor y sus filas llegan hasta el paginador, sin franja vacía; si no caben todas, la última que se ve queda cortada en el borde y las demás se desplazan dentro, como en cualquier lista con scroll. En el teléfono la lista se desplaza con la página.
- **Filtros en el navegador:** sin `serverSide`, `text` busca «contiene» en lo que pinta la celda y `select` y `lookup` comparan por igualdad con el campo de la fila (`filter.key` si no es el de la columna); si ese campo es una lista, la fila entra cuando uno de sus elementos es el valor elegido (una venta cobrada con efectivo y tarjeta sale filtrando por cualquiera de los dos).
- **Panel de filtros:** el embudo de la barra lo abre; lo elegido llega a la lista al pulsar «Aplicar», y «Limpiar» quita todos los filtros. Desde 834 px va junto a la lista, que se estrecha, y mide lo que la tabla: en una lista más larga que la pantalla, su pie con «Limpiar» y «Aplicar» se queda abajo, a la vista. Con el teclado del teléfono o la tableta abierto, el campo con el cursor se queda a la vista por encima del pie, con las opciones encontradas debajo de un buscador (`lookup`); si no cabe todo, se ve la caja y las primeras. Lo hace `useFieldInView`, que deja fuera del panel la ayuda de Ionic con el teclado: cuenta con uno de 290 px y guarda ese sitio bajo la página aunque la ventana de la app de Android ya se haya encogido, y el pie quedaba encima de los campos, también al cerrar el teclado. Por debajo de 834 px es una hoja sobre la lista. El Atrás del sistema en la app de Android lo cierra, como cierra la ventana de columnas, y la lista se queda a la vista (`useSystemBack`). Abrirlo o cerrarlo mueve la lista bajo el dedo, así que durante lo que dura un doble toque (500 ms, contados desde que el dedo toca y no desde que la página lo atiende, que con la lista ocupada en redibujarse llega tarde) un toque en el mismo sitio (a 25 px o menos) que el que lo abrió o cerró no llega a nada: un doble toque en «Aplicar» solo aplica, sin pasar de página ni pulsar la acción de la fila que queda debajo, y un doble toque en el embudo lo deja abierto. Lo hace `useDoubleTapShield`, que no toca los clics del teclado. Un filtro que la página no puede leer o que el servidor rechaza (`filterErrors`) pone el embudo en rojo («Filtros (revisa los marcados)») y su motivo bajo el campo, como el de un campo de formulario: se va mientras se corrige y vuelve al cerrar el panel, con «Aplicar» o sin él, mientras ese mismo valor siga aplicado, aunque se haya tocado y vuelto a escribir igual; uno aplicado con otro valor espera a lo que la página diga de él.
- **Buscador:** en el teléfono y en la tableta (hasta 1024 px) ocupa su propia línea, con los controles de la barra debajo, para que su texto de ayuda (`searchPlaceholder`) se lea entero; en el escritorio mide 22 rem. Escribe a 16 px, como los demás campos, no a los 17 de Ionic. Un texto de ayuda cabe en el buscador del teléfono, unos 29 caracteres («Search ticket or destination…»), también en un teléfono de 360 px con la interfaz al 120 %, que deja la página en 300 px: uno más largo sale con «…». Por debajo de 375 px el campo ocupa toda su línea, sin el margen de 12 px que Ionic le deja a cada lado, y la barra deja 8 px a cada lado, como las celdas de debajo, en vez de 16, para que en un teléfono de 320 px y en uno de 360 px al 120 % quepa el mismo texto.
- **Filtros propios:** un `ion-select` que la página pone directamente en el slot `filters` (o `toolbar`) va enmarcado como los selectores de la barra y mide lo que la opción que enseña (entre 6,5 y 16 rem), así que su texto no se corta.
- **Crear y acción principal de la barra:** `addable` pinta el «+» relleno, sin texto, con `labels.add` («Añadir cita») como nombre accesible y como título: el «+» ya dice crear, y lo que crea lo dice la lista. `primaryAction` (`label`, `icon`, `add` si no lleva) es otro botón con el mismo aspecto y la misma regla: solo el icono, con `label` como nombre y título; `showLabel` pinta también el texto, solo para la acción cuyo icono no se entiende solo.
- **Descargar, importar y piezas del proyecto:** con la tabla de servidor que enseña en `table` (la de `useServerTable({ operation })`), cuya consulta de lista (`listQuery`, `{ operation, params }`: la operación de lectura de la lista y lo que la pantalla le manda ahora, filtros, búsqueda y orden, sin página) la toma la propia tabla tal como está al pulsar, sin que la pantalla se la pase a mano, la barra lleva «Descargar», un botón solo con el icono de descarga que abre un menú con Excel, PDF y CSV, cada opción con su icono y su texto. Al elegir uno, la tabla llama a `exportList` de la carcasa (`createShell({ chrome: { exportList } })`) con `{ operation, params, format: 'xlsx' | 'pdf' | 'csv', title, columns, filterColumns, filters }`: todas sus columnas, también las que esperan bajo la fila y nunca una `cellType: 'actions'`, cada una con su cabecera y, si pinta con palabras los valores de una lista cerrada (un estado, un entorno), el texto de cada valor (`options`), para que el fichero diga esas palabras y no el código: las que da en `exportOptions` (`{ value, label }[]`, para una columna sin un filtro que los nombre) o, sin ellas, las opciones de su filtro `select`; el `value` de un sí o un no es `'true'` o `'false'`, como los casa el servidor, y las palabras de un valor vacío («Sin asignar») van con `value: ''` (en el Hub; sin ellas, o en un servidor que no las lea, sale vacío); una columna cuya `key` no es un campo de la fila dice cuál se descarga con `exportKey`; `filterColumns` y `filters` son los filtros que ofrece la tabla y los aplicados, para que el fichero diga cómo se filtró. Un filtro que la pantalla pone fuera de la tabla (un selector de su barra, el periodo de encima) se declara en `screenFilters`, con la misma forma que `filterFields` y las palabras de la pantalla: no pinta ningún control ni cuenta en el embudo, y «Descargar» y las piezas del proyecto lo dicen con su nombre y con el valor con el que se pide la lista (los `params` de `table`). Mientras se hace el fichero el botón enseña su progreso y no se puede volver a pulsar; un fallo sale como toast de error, con las palabras del servidor si las da (el tope de filas) o «No se pudo descargar la lista.». Sin consulta de lista (sin `table`, o una tabla sin `operation`) o sin `exportList` no hay «Descargar». `importable` añade «Importar», el icono de subir, que abre el selector de un `.csv` o un `.xlsx` y emite `import` con el fichero; `importing` lo deja ocupado mientras la pantalla importa. Las piezas del proyecto (`chrome.tableTools`, como «Analizar» del Hub) se montan junto a ellas, solo en una tabla con consulta de lista, con `DataTableToolProps` (`listQuery`, `title`, `filterColumns` y `filters`, los filtros que ofrece la tabla y los aplicados); su botón, de solo icono, toma el aspecto de los de la barra. Van detrás del embudo y antes del «+»; hasta 1024 px, al final de la línea del título, que tiene sitio, para que la de los controles no crezca. El título les cede su ancho hasta su palabra más larga, nunca menos: lo que no cabe a su lado (un selector de la página en una tabla sin buscador) pasa a la línea siguiente en vez de pintarse encima. Si hay más de una y no caben, se pliegan en un solo «Acciones de la lista» («⋮») que las lista como filas con icono y texto («Descargar Excel», «Importar», la pieza): siempre en el teléfono y, a cualquier ancho, cuando cada una con su botón llevaría la fila de la barra a una línea más (lo mide la propia barra, con el tamaño de cada pieza antes de encoger, como parte las líneas el navegador). Una pieza sabe que está en ese menú con `useTableToolMenu()`, se pinta como un `ion-item` y actúa con `closeThen`, como en el «⋮» de `AppTopbar`.
- **El estado en la dirección (`routeQuery`):** apagado por defecto. Encendido, la tabla guarda en la dirección (`route.query` de vue-router) lo que la persona ve: `search`, `sort` y `dir`, un parámetro por filtro con su nombre (`status=active`, `date_from`), `page` (desde 1), `size`, `columns` (las puestas en la tabla y, con `-` delante, bajo la fila) y `expanded` (la fila abierta); la primera página y el orden, el tamaño y los filtros con los que empieza no se escriben, un `sort` que nombra una columna que no ordena (en modo servidor, sin `sortable: true`) se lee como el orden de partida, un parámetro que falta deja lo que la tabla tenía al empezar, un filtro de partida que la persona quita se escribe vacío (`status=`) para que no vuelva al recargar, un enlace a la lista no nombra el filtro de partida con su mismo valor (la tabla lo tomaría por un filtro que la pantalla leyó de la dirección y no recordaría que se quitó): lo calla, o lo nombra vacío o con otro valor, y los parámetros propios de la pantalla (`tab`, `period`) y su `#` se quedan como están. Al recargar, volver atrás o abrir el enlace, la lista sale como se dejó, y la pantalla se entera con los mismos eventos que ya escucha (`update:search`, `sortChange`, `update:filters` y `filtersChange`, `pageSizeChange`, `update:columnChoice`, `update:expanded` y, el último, `pageChange`, antes de su `onMounted`, así que su primera consulta ya pide esa página). Buscar, ordenar, filtrar, paginar, cambiar el tamaño, elegir columnas y abrir una fila sustituyen la entrada del historial; abrir el panel de filtros o la elección de columnas añade una (`modal=filters`, `modal=columns`) que el atrás del navegador o el del sistema en la app de Android cierra, sin salir de la lista, y cerrarlo con su propio botón vuelve atrás cuando la lista está detrás en el historial, también tras recargar (si se abrió desde un enlace sin la lista detrás, sustituye su entrada por la de la lista). `true` escribe los parámetros con su nombre; la segunda tabla de una pantalla, también la de otra pestaña, pasa su prefijo (`route-query="slots"` escribe `slots.page=2`). Una tabla que sale de la pantalla (otra vista, otra pestaña) se lleva sus parámetros de la dirección, para que la siguiente no los tome por suyos. Una tabla dentro de un diálogo no lo enciende. Solo lee y escribe mientras su pantalla está a la vista: Ionic deja montada la de debajo. Mientras la persona sale a otra pantalla (la fila que abre su registro, con su página aún cargando), no escribe: una búsqueda que llega en ese momento no cancela la salida; se escribe cuando la salida no llega a hacerse (la rechaza una guarda, la sustituye otra o su página no carga) o, si se hace, al volver a la lista. Sin router no hace nada. El cálculo puro (leer y escribir el estado) es `routeQuery.ts`; lo conecta `useRouteQuery`.
- **El registro abierto, con su dirección:** cada entidad abre su registro en una página o en una ventana sobre la lista, y las dos tienen dirección propia, que vuelve al recargar, se comparte y se abre en otra pestaña. **En página**, el registro es su ruta con su id (`/cash_register/sessions/:id`): la de detalle si la pantalla la tiene o, si no, el formulario con el que se crea, ya relleno (`/demo/items/:id/edit`, con el `ItemForm.vue` del alta). La fila la abre con `router.push`, que añade una entrada, y el Atrás de la barra (`AppPage`) la cierra: vuelve atrás en el historial y, si se abrió desde un enlace sin la lista detrás, sustituye la entrada por la de la lista; no hace falta nada más. **En ventana**, con `routeQuery`, `v-model:record` es el id del registro que la pantalla enseña sobre la lista (`null`, ninguno) y va en la dirección de la lista como `open=<id>&modal=record` (la segunda tabla de la pantalla, con su prefijo). La fila lo abre poniendo su id, lo que añade una entrada al historial que el atrás del navegador o del sistema cierra; cerrarla con su propio botón (poner `null`) vuelve atrás y, si se abrió desde un enlace sin la lista detrás, sustituye la entrada por la de la lista; otro registro sobre el abierto sustituye su entrada. Al recargar o abrir el enlace, la tabla lo emite y la pantalla abre su ventana, que carga el registro por su id, porque puede no estar en la página de la lista; en el teléfono va a pantalla completa (`FormModal` con `phoneLayout="fullscreen"`). Las dos formas llevan «Copiar enlace» (`CopyLinkButton`: en la página, en el slot `actions` de `AppPage`; en la ventana, `copyLink` de `FormModal`, o de `PaperModal` si lo que se abre es un papel, como el tique de una venta). Un formulario de alta aún no tiene dirección. La pantalla de una ventana no lo escribe a mano: `useRecordWindow({ rows, read, readError, allowed, readOnly })` da `record` (el `v-model:record` de la tabla), `shown` (el registro de la ventana, o `null` en un alta; se queda mientras la ventana se cierra), `open` (su `v-model:open`: cerrarla con su botón o al guardar quita el registro de la dirección), `show(fila)` (tocar la fila) y `create()` (el alta, en la misma ventana y sin dirección). Un registro que la lista no enseña se lee con `read(id)`; si no se puede leer, un toast de error dice por qué (las palabras del servidor o `readError()`) y la lista se queda como estaba; si el atrás llega antes que la lectura, la ventana no se abre; quien no puede abrir el registro desde su fila (`allowed`) tampoco lo abre desde un enlace, y un toast de error le dice «No tienes permiso para abrir esto.»; y una lista que ahora solo enseña sus registros (`readOnly`: los eliminados, una tarifa desactivada) no abre ninguno desde un enlace, como no lo abre su fila, y no dice nada.
- **La fila abierta al lado (`current`):** una pantalla que enseña el registro en una zona propia junto a la lista, y no en una ventana (una conversación junto a su bandeja), pasa su clave en `current`: esa fila lleva el tinte del color principal y una barra al inicio, y se anuncia como la actual (`aria-current`). No abre nada ni cambia la dirección: la zona y su dirección son de la página.
- **La selección sigue a la lista (`selectable`):** una fila marcada que desaparece de la lista (se borra aquí o en otro dispositivo, o deja de cumplir el filtro) sale también de la selección, y la página recibe `update:selected` sin ella; no tiene que quitarla por su cuenta. Lo marcado se conserva al cambiar de página, de búsqueda, de filtro o de orden, y mientras la lista se vuelve a leer o no se puede leer. Una tabla de servidor lo sabe porque su `total` baja: una fila de otra página, que no está a la vista, sigue marcada. Y no distingue un borrado de un desplazamiento: si desde otro dispositivo sale de la lista una fila de una página anterior, la primera fila de la página a la vista pasa a la anterior y, si estaba marcada, se desmarca.
- **Una columna solo para la descarga (`exportOnly`):** un dato que la tabla ya enseña dentro de otra columna (el asunto bajo el contacto) va en el fichero con su propia columna, en su sitio, y la tabla no lo pinta nunca: ni en la tabla, ni bajo la fila, ni entre las columnas para elegir, así que tampoco añade la flecha de abrir la fila.
- **Soltar ficheros (`fileDrop`):** apagado por defecto, y apagado no escucha ningún arrastre. Encendido, mientras la tabla está montada y su página a la vista, toda la página recibe los ficheros que se arrastran desde el ordenador (también la barra lateral y la cabecera) y la tabla los emite en `filesDrop`, tal como los da el navegador: no sube nada ni los comprueba, eso lo hace la pantalla por su camino de subida. Mientras se arrastran, la pinta la propia tabla con `FileDropOverlay`: toda la pantalla se oscurece y se difumina como detrás de un modal y en el centro sale una tarjeta con el icono de subir, `labels.fileDrop` («Suelta aquí los archivos para subirlos») y `labels.fileDropHint` («Uno o varios a la vez», o los formatos que acepta la pantalla). Al salir el arrastre de la ventana o pulsar Escape desaparece sin entregar nada. Con dos tablas con `fileDrop` en la misma pantalla, recibe la primera que se encendió. En el teléfono y la tableta no hay arrastre desde el ordenador, así que nunca aparece ni tapa el menú «Acciones de la lista»: la subida sigue en el botón de la pantalla.
- **Úsalo cuando** una pantalla lista registros de una entidad; el alta va por `addable` (emite `add` y la página abre su formulario).
- **No lo uses cuando** son unos pocos puntos fijos sin búsqueda ni acciones → `ion-list`; una tarjeta de registro fuera de una lista: aún no existe (ver al final).
- **Identidad, imagen y persona:** `identity` pinta la primera columna como el registro: un icono en su baldosa (`icon(row)`), el texto de la columna y una segunda línea más suave (`subtitle(row)`). Si los registros son personas, `person: true` pone en lugar de la baldosa su `UserAvatar`, con las iniciales del texto de la columna o la foto que da `image(row)`, sin icono que elegir. Con `image(row)` (la URL de una foto, o `null`) pinta en su lugar una miniatura cuadrada recortada (`object-fit: cover`) sin texto alternativo, porque el nombre ya está al lado; la fila sin foto, o cuya foto no carga, conserva la baldosa del icono en el mismo hueco, así que las filas no bailan. La miniatura ocupa lo mismo que el icono, también en el ancho mínimo del nombre.
- **API:** `columns` (con `identity` (`icon`, `image`, `person`, `subtitle`, `testid`), `toggle`, `priority` (un número), `minWidth`, `cellType` (`text`, `tags`, `amount`, `date`, `dateTime` o `actions`), `tags`, `secondary`, `hidden`, `cell`, `filter`, `exportKey`, `exportOptions`, `exportOnly`…), `rows`, `rowKey`, `loading`, `error`, `searchable`, `screenFilters`, `filters`/`filterFields` (tipos `text`, `select`, `date`, `daterange`, `range`, `boolean` y `lookup`, uno entre muchos; los extremos de un `range` son cajas de texto, nunca `type="number"`, y su cifra llega a la página como la lee el servidor, «5,2» → «5.2»; en un `range` de números enteros (`step` entero) con los miles del idioma de la página, «1.000» en español son mil y «1,5» llega tal cual, para que la página diga que no es un entero; un importe (`amount`) llega tal cual, y en modo cliente la tabla lo lee con los miles del idioma de la página, y uno que se puede leer de dos maneras («1.250») no filtra; siempre en el panel tras el embudo de la barra, también en el teléfono), `serverSide` con `total`, `page`/`pageSize`/`sort`/`sortDir` (en modo cliente también: sin ellos la tabla lleva los suyos; con ellos los aplica y avisa de cada cambio), `actions` (`id`, `label`, `ariaLabel`, `icon`, `showLabel`, `color`, `disabled`, `loading`, `hidden`, `pinned`, `menuOnly`), `maxInlineActions` (2, el máximo), `addable`, `primaryAction` (`label`, `icon`, `showLabel`), `columnPicker`, `columnChoice`, `expanded`, `record`, `current`, `rowClickable`, `selectable`, `entityLabel`, `fill`, `table` (`DataTableLink`, lo que tenga su `listQuery`: `useServerTable`, o una lista que filtra en el navegador y lee con la misma consulta), `importable`, `importing`, `fileDrop`, `routeQuery`, `testid`; slots de celda (el `cell` de cada columna, con `{ row, value, column, detail }`), `row-actions` (solo para un control que no puede ser una acción: nunca se pliega), `toolbar`, `filters`, `empty`; eventos `add`, `action`, `toggle`, `rowClick`, `pageChange`, `pageSizeChange`, `sortChange`, `loadMore`, `retry`, `update:search`, `update:filters`, `update:selected`, `update:columnChoice`, `update:expanded`, `update:record`, `import`, `filesDrop`. Las pruebas de una página leen y pulsan las acciones de una fila, estén en sus botones o en su «⋮», con `offeredRowActions` y `pressRowAction`, y leen la tabla con `columnHeaders`, `rowCells` y `openRow`, de `@erplora/ui/testing/data-table`. De esa misma entrada, `provideListTools({ exportList, tools })` da a su montaje la carcasa con su `exportList` y sus piezas, `listQueryOf` lee la consulta de lista de su `table`, como está ahora, `offeredListTools` dice lo que ofrece la barra (`download`, `import` y cada pieza por su nombre), `downloadList(w, 'xlsx')` descarga en un formato y devuelve el `request`, e `importFile(w, fichero)` elige un fichero en «Importar»; las cinco toman el `testid` de la tabla cuando la página tiene más de una. Esa misma entrada da el ancho de la caja que happy-dom no calcula: `layOutBox(ancho, ventana)` antes de montar (con la ventana, también las media queries; `layOutBox(356, 390)` es un teléfono), `resize(ancho)` para cambiarlo y `clearLayout()` para deshacerlo; y `mockResizeObserver`. Los sustitutos de los elementos de Ionic que solo funcionan en un navegador de verdad están en su propia entrada, `@erplora/ui/testing/ionic`: `PopoverStub` (un `ion-popover`, como el del «⋮», que enseña su contenido mientras está abierto y por el que la prueba emite `willDismiss`, cuando Ionic empieza a cerrarlo, y `didDismiss`, cuando ya se ha ido: un menú cierra su estado en el primero, porque lo que se abre mientras el anterior se va es un menú nuevo que el final del viejo no debe cerrar; se pasa en `global.stubs: { IonPopover: PopoverStub }`) y `FakeIonSearchbar` (un `ion-searchbar` con su campo y su botón de borrar; se registra con `customElements.define('ion-searchbar', FakeIonSearchbar)`). Esa entrada no carga Ionic ni la tabla, así que sirve también en la prueba de una página sin Vue.
- **Ionic:** `ion-searchbar`, `ion-select`, `ion-checkbox`, `ion-popover`, `ion-list` e `ion-item` (el «⋮» y el selector de columnas), `ion-modal` (el selector de columnas), `ion-toggle`, `ion-infinite-scroll`, `ion-button`, `ion-spinner`, `ion-note`.

### `useServerTable`, `useTablePages`, `tablePaging`, `useLiveList`, `liveListOf`, `useLiveAllRows`, `windowsOf`
`import { tablePaging, useLiveList, useServerTable } from '@erplora/ui/components'`
- **Para qué sirve:** la tabla de servidor de una lista viva, la misma en todas las pantallas: el estado de sus páginas, su búsqueda y su orden (`useServerTable`), la lectura viva de sus filas (`useLiveList`) y lo que la `DataTable` toma de ese estado (`tablePaging`, con `v-bind`) y de la tabla en su `table` (la consulta de lista de «Descargar» y «Analizar»). En el teléfono la lista crece al llegar al final desde la primera fila de la página, en ventanas de 100 filas como mucho (lo más que da el servidor de una vez), cada una con su suscripción viva: las filas se juntan en orden mientras cada ventana haya llegado, nunca saltando una, y la lista dice «cargando» hasta que contestan todas sin vaciar las filas que ya enseña.
- **Úsalo cuando** una pantalla lista los registros de una lectura paginada en el servidor (`rows`, `total`, `limit`, `offset`), o necesita una lista entera viva (una hoja que imprime, la agenda de un día, un plano) → `useLiveAllRows`.
- **No lo uses cuando** la lista llega entera y la pagina la tabla en el navegador → `DataTable` sin `serverSide`; es un solo registro → `useLive` de `@erplora/ui/sdk`.
- **API:** `useServerTable({ operation?, sort?, pageSize?, sortForm?, maxSearch?, filters?, narrowed? })`: `operation` es la lectura de la lista (`'sale.sale.list'`), y con ella la tabla lleva su consulta de lista; `sort` es el orden de partida, la columna con «-» delante si es descendente (`'-created_at'`); sin él, la lista sale en el orden propio de su lectura (esta sesión la primera, el propietario el primero) y no manda orden ni marca columna hasta que la persona elige una, y vuelve a ese orden con una dirección sin `sort`; `sortForm: 'split'` manda la columna y la dirección aparte (`sort` y `dir`) a la lectura que las toma así; `maxSearch`, el largo que acepta su búsqueda (la corta a él); `filters`, los filtros propios de la página, que van delante en la consulta de cada ventana y, si cambia lo que dicen, vuelven a la primera página; `narrowed`, si esos filtros estrechan las filas. Da `search`, `sort`, `dir`, `page`, `pageSize`, `windows`, `query` (lo que comparten las ventanas, sin la página), `params`, `listQuery` (`{ operation, params: query }`, la consulta de «Descargar» y «Analizar» que la `DataTable` toma de su `table`: la pantalla escribe `:table="table"` y no se la pasa a mano; sin `operation`, ninguna),  `filtered`, `goToPage`, `setPageSize`, `loadMore`, `setSort` y `restart({ narrowed })`. Con un tipo, `useServerTable<Orden>`, la consulta lleva el orden que acepta la lectura (sin orden de partida, uno que puede faltar) y un orden de partida que no acepta no compila. `useTablePages(tamaño)` son solo las páginas, para una lista sin orden de columnas. `useLiveList(op, query, windows)` da `data` (la primera página con las filas de todas las ventanas y su `limit`), `status`, `pending`, `error` y `refresh`; `liveListOf('<nombre>')` sigue una lectura que llama a sus filas de otra manera (`items`). `useLiveAllRows(op, query)` lee la lista entera hasta 1000 filas y da `rows`, `total`, `complete`, `status`, `pending`, `error` y `refresh`. `pending` dice que la consulta de ahora aún no tiene respuesta, diga lo que diga la conexión, y es lo que la `DataTable` toma como `loading` (`:loading="pending"`): sin conexión, un filtro que aún no se había leído deja `status` en `reconnecting` y a la vista las filas del filtro anterior, así que con `status === 'loading'` la tabla diría que no hay nada. El aviso «Reconectando…» sigue saliendo de `status`. Con conexión, mientras llega la respuesta de una consulta nueva, la lista deja a la vista las filas de la anterior (no parpadea al pasar de página o cambiar el orden); mientras la conexión se recupera, no: `data` (de `useLive` y de estas listas) no da la respuesta de otra consulta como si fuera la de ahora. `windowsOf(inicio, filas, tamaño)` corta filas en ventanas, para una lista que crece con «Cargar más».
- **La página vaciada** por cambios en otro sitio la deja la `DataTable` (ver su entrada): la pantalla no la sigue a mano.
- **Ionic:** ninguno; cada ventana es un `useLive` de `@erplora/ui/sdk`.

### `AlignedCardGrid`
`import { AlignedCardGrid } from '@erplora/ui/components'`
- **Para qué sirve:** una rejilla de tarjetas a 1, 2 o 3 columnas (teléfono, tableta, escritorio) en la que las secciones de cada tarjeta quedan a la misma altura entre columnas.
- **Úsalo cuando** tarjetas con las mismas secciones se comparan lado a lado, como los planes de precios.
- **No lo uses cuando** las tarjetas son registros de una lista → `DataTable`.
- **API:** prop `rows` (1–12, las filas que ocupa cada tarjeta); slot por defecto con las tarjetas, que alinean sus secciones con `grid-template-rows: subgrid` y `overflow: clip`, con una alternativa apilada sin subgrid.
- **Ionic:** ninguno (rejilla CSS); las tarjetas pueden ser `ion-card`.

### `CollapsibleChecklist`
`import { CollapsibleChecklist } from '@erplora/ui/components'`
- **Para qué sirve:** una lista de puntos con marca que enseña los primeros y un botón «ver todos» / «ver menos».
- **Úsalo cuando** lo que incluye algo (las funciones de un plan) es largo y la tarjeta tiene que seguir corta.
- **No lo uses cuando** los puntos son registros con acciones → `DataTable`; la lista entera cabe → `ion-list`.
- **API:** props `items` (`{ text, testid? }[]`), `collapsedCount` (5), `showAllLabel` y `showFewerLabel` (los textos del botón, de la página), `toggleTestid`; `v-model:expanded`.
- **Ionic:** `ion-list`, `ion-item`, `ion-label`, `ion-button`, con `HubIcon`.

## Formularios y campos

Un control que no se puede usar no se queda en gris sin decir por qué: lo dice debajo, con su `helper-text` sacado de la
misma condición que lo apaga (`:disabled="fijo"` y `:helper-text="fijo ? motivo : undefined"`), o se deja encendido y el
servidor contesta su motivo al pulsarlo. En un `ion-select` o un `ion-toggle` apagado, el tema atenúa el control y no su
ayuda, que se lee como la de uno encendido (`src/shell/theme/polish.css`).

Un campo sin borde (el buscador del filtro `lookup` de `DataTable`) se ve solo por su relleno, y ese relleno es un velo
del color del texto sobre lo que tenga debajo, como el buscador gris de Ionic: el primer gris del tema
(`--ion-color-step-50`) es en oscuro el mismo color que una tarjeta o una fila, y el campo desaparece. Lo mide
`src/field-fills.test.ts` en cada tema y paleta, contra cada superficie: un campo sin borde que no se distinga de ella
lleva un borde o ese velo.

### `FormModal`
`import { FormModal } from '@erplora/ui/components'`
- **Para qué sirve:** un formulario corto en un diálogo, con Guardar y Cancelar, su estado de envío y el error del servidor (el mensaje arriba y el de cada campo en el slot). El motivo de un campo se quita en cuanto la persona cambia ese campo, que reconoce por su `name` o por el motivo que enseña (el de un elemento de una lista escrita en un solo campo, `send_to.2`, también, al cambiar `send_to`; un elemento con su propio control, como cada día de una semana, solo al cambiar el suyo); el que la ventana escribe aparte, sin un campo de su nombre (bajo las líneas de un horario), en cuanto cambia un campo de la caja más cercana que lo rodea. El aviso de arriba se quita en cuanto la persona cambia algo, diga lo que diga (también un rechazo que no nombra ningún campo, «No puedes quitar más sesiones de las que quedan»): lo cambiado puede ser justo lo que lo corrige, y si no lo es, el siguiente intento lo vuelve a decir. Lo que se cambia de un toque, sin teclear, cuenta igual: `Combo`, los campos de fecha y hora, `ChoiceButton`, `QuantityStepper` y `ReorderList` se lo dicen al formulario que los rodea con un `input` nativo, y un control propio de la página hace lo mismo. El motivo de un campo que la ventana no pinta sale también arriba y se quita al cambiar ese campo o, si ningún control lleva su nombre, al cambiar cualquiera. Lo ya corregido solo vuelve con la respuesta del siguiente intento: un rechazo nuevo, otra vez el mismo cuando `pending` vuelve a apagarse tras pulsar Guardar, o lo que la ventana vuelve a juzgar ella misma al pulsar Guardar, sin enviar, aunque diga lo mismo que la vez anterior (una salida vuelta a poner antes de la entrada después de corregirla): basta con que entregue un `error` nuevo. Ni cerrar y volver a abrir la ventana ni un Guardar que la página para antes de enviar dejando el rechazo como estaba (un color mal escrito, con el rechazo del servidor de antes) lo traen de vuelta, porque nadie ha vuelto a juzgar lo corregido. El motivo de un campo sale una sola vez, debajo de ese campo: si el mensaje del rechazo es el motivo que ya pinta un campo marcado (un nombre que ya tiene otro registro), el recuadro de arriba no lo repite; arriba queda lo que no dice ningún campo. Si el campo rechazado ha quedado fuera de la vista (un formulario largo en el teléfono, Guardar al final), la ventana sube hasta él y lo deja con su etiqueta entera y un margen por encima. Lo mismo cuando es la propia página la que para Guardar antes de enviar y marca un campo (un precio negativo que no puede leer): la ventana sube hasta el primer campo marcado, para que nunca parezca que Guardar no hace nada; si la página envía, espera a su respuesta. Nunca pasa del alto ni del ancho de la página en la que se abre, tampoco en Chrome de una tableta o un móvil con la barra de direcciones a la vista ni con el tamaño de la interfaz al 120 %: si no cabe, los campos se desplazan entre el título y los botones, que siempre se ven (también en una tableta en horizontal con un pie de varias filas). Un párrafo encima de un campo ya va separado de su rótulo, también dentro de `ConfirmDialog` (ver «Reglas»). Lo que va directamente en el slot queda uno bajo otro, y cada campo con contorno (o el bloque que abre uno, como una fecha) deja encima el hueco de siempre de los formularios con lo que tenga arriba, un campo, un párrafo o un aviso, sin una regla propia de la página; una ventana que ya separa sus campos con su propia rejilla la conserva. Un título largo pasa a las líneas que necesite, nunca se corta con «…»; un número o un código unido por un guion («Ajustar la propina de 20261231-0005», «¿Marcar F2026-000001 como pagada?») pasa entero a la línea siguiente en vez de partirse tras el guion, y solo uno más ancho que la línea se parte por dentro. Una palabra unida por un guion («Fernández-Villaverde») se parte por él como en un texto impreso.
- **Úsalo cuando** se crea o edita algo de pocos campos sin salir de la pantalla. Una tarea que se hace sin salir de su pantalla y pide más (reservar una cita: quién y qué a un lado, cuándo al otro) va en `size="xl"`, a dos columnas en tableta y escritorio, con `phoneLayout="fullscreen"` en el teléfono y lo elegido en el slot `summary`.
- **No lo uses cuando** el formulario de una entidad es largo → una página con `AppPage`; lo que hay que decir no es un rechazo sino algo que la ventana no puede hacer, se escriba lo que se escriba (una lectura que ha fallado) → un `InlineFeedback` en el slot, que se queda, y no `error`; es una pregunta de sí o no → `useConfirm`.
- **API:** `v-model:open`, `title`, `submitLabel`, `pending`, `error`, `size` (`sm` 420 px, `md` 480 px, `lg` 640 px para una ventana de lectura, `xl` 920 px para un formulario a dos columnas; nunca más ancho que la página), `phoneLayout` (por debajo de 640 px: `sheet`, la hoja desde abajo tan alta como sus campos; `card`, la tarjeta centrada de una confirmación; `fullscreen`, la pantalla entera con el título y los botones fijos, los campos con scroll entre ellos y los botones por encima de la barra de gestos), `missing` (los campos que aún faltan, por el nombre de su marca y en el orden en que se ven; los da `missingOf({ guest_name: name, preferred_time: time })`, que se queda con los vacíos, sin elegir o sin cumplir, y admite las palabras de la página para el que las necesite, `missingOf({ lines: lines.length > 0 }, { lines: 'Añade al menos un plato.' })`; Guardar sigue encendido y, al pulsarlo, no envía nada: cada campo que falta sale marcado por `fieldErrors` con «Rellena este campo.» o con esas palabras, la ventana va hasta el primero, con su motivo entero por encima de los botones, y la marca se quita al rellenarlo. Lo que la página dice ella misma fuera de cualquier campo (el motivo de sus líneas debajo de ellas, pintado desde el principio o solo al pulsar) también se lleva a la vista, si lo escribe con las palabras del motivo o lo marca con `data-missing`; lo mismo con un rechazo del servidor que la página escribe aparte, que va antes que el aviso rojo de arriba; un botón principal no se apaga por un dato que falta), `submitDisabled` (lo que la ventana no puede enviar se escriba lo que se escriba: aún se está leyendo algo), `submitHint` (lo que aún falta mientras Guardar está apagado, una cosa cada vez: «Escribe el nombre para continuar.»; sale en su propia línea encima de los botones, del lado de Guardar, que siempre se ve, y el lector de pantalla la anuncia cada vez que cambia (`role="status"`); con Guardar encendido o en una ventana de solo lectura no sale), `readonly`, `canDismiss` (lo que pregunta la página cuando la persona cierra la ventana; cerrarla la página, o quitar el sitio donde estaba, no pregunta), `copyLink` (un registro abierto en su ventana sobre la lista, con su dirección: «Copiar enlace» junto al botón de cerrar, `<testid>-copy-link`), `ranges` (los campos que el servidor juzga juntos: los dos extremos de un rango, `[['min_choices', 'max_choices']]`, o lo que distingue un registro de otro, `[['product_id', 'min_quantity']]`; un campo puede estar en varios grupos: el motivo que dice bajo uno, un máximo por debajo del mínimo o un producto que ya tiene precio desde esa cantidad, se quita también al cambiar otro de su grupo, si el rechazo no dice nada de ese otro; uno que sí lo dice solo quita el suyo), `testid`; slot por defecto con `{ fieldErrors, pending }`, slot `footer` (sustituye a los botones) y slot `summary` (lo elegido, «12:00 – 12:30 · 30 min», al principio del pie y los botones al final, con una línea que separa el pie de los campos; en el teléfono, en su propia línea encima de los botones; va con los botones de siempre o con los del slot `footer`); eventos `submit` (no cierra: la página pone `open = false` cuando su orden sale bien) y `cancel`. Un formulario que no es `FormModal` (el de una página, un alta rápida dentro de un buscador) hace lo mismo con `useFormRefusal(form, error, { ranges })`: se le da su `<form>`, el error de su orden y, si tiene, los extremos de sus rangos, y devuelve lo que el rechazo aún dice (`fieldErrors`, `showsError`), con la misma regla para saber qué se ha corregido, y lleva a la vista el primer campo marcado, con el motivo que sale debajo entero y por encima de los botones, el motivo que la página escribe aparte o, si no hay ninguno, el aviso rojo, porque el botón pulsado puede estar lejos; con `inView: () => null` se queda quieto (un guardado que nadie ha pulsado). Quien pinta su propio aviso lo pinta mientras `showsError` lo diga, nunca con el error a secas. Tampoco repite lo que un campo ya dice bajo sí: `useSaidUnderAField(form, error)` dice si el mensaje del rechazo es el motivo que un campo del formulario pinta o que la página escribe aparte, y entonces el aviso no sale (el motivo se dice una vez, bajo su campo, y Guardar lleva a la vista ese campo y no el aviso); `SettingsFormFooter` y `FormModal` ya lo hacen con el suyo. `useRefusal(error, { inView: form })` es la pieza de debajo, para quien dice a mano qué campo cambió; `inView` es el formulario en el que lleva a la vista lo que el rechazo marca. Lo que falta por rellenar se dice en esos formularios con `useMissingFields(missing, error)`: al pulsar el botón, que sigue encendido, `stops()` dice si falta algo; su `refusal` es el error que se le da a `useRefusal`, y `stillMissing(fieldErrors)` quita la marca de lo ya rellenado; después de `stops()` se llama a `sayItAllAgain()` de esa pieza, que vuelve a llevar a la vista lo que falta. Un formulario que solo usa `useMissingFields` lo hace con `bringMarkIntoView(form)`; una frase que la página escribe aparte lleva `data-missing`.
- **Dónde abre:** en lo marcado con `data-autofocus`; si no hay nada marcado, en el primer campo en que se escribe y, si no tiene campos, en sus botones. Una hoja que no debe subir el teclado del teléfono (un plato de la carta, las líneas de un pedido) marca con `data-autofocus` y `tabindex="-1"` el bloque que enseña: el foco empieza allí para el lector de pantalla, sin contorno alrededor, porque no es algo que se pulse.
- **Ionic:** `ion-modal`, `ion-header`, `ion-toolbar`, `ion-title`, `ion-buttons`, `ion-button`, `ion-spinner`; el hueco encima de cada campo de su slot lo da el tema (ver «Reglas»).

### `OperationFields`, `useOperationForm`, `operationFormOf`, `operationRules`, `configureOperationForms`
`import { OperationFields, useOperationForm } from '@erplora/ui/components'`
- **Para qué sirve:** que un formulario no repita a mano lo que el servidor ya define en el modelo de su operación.
  `useOperationForm(operación)` lee ese modelo (una vez por operación e idioma, al montarse el componente, así que la
  ventana ya lo tiene al abrirse) y da sus `rules`: `required`, `maxLength`, `minLength`, `minimum`, `maximum`, `options`
  y `missing(valores)`, lo que va en el `missing` de `FormModal` (los obligatorios y los textos que el servidor no
  acepta vacíos, como el nombre de una edición; un registro, una opción o una cifra opcionales vacíos no cuentan,
  porque no se envían); `blank()`, los valores de una ficha nueva (el valor por defecto de cada
  campo), y `sent(valores, { locale, money })`, lo que se envía: cada texto sin espacios alrededor, una cifra con sus
  miles leídos como los escribe el idioma de la página y un importe en la unidad menor de su moneda (lo que no es una
  cifra, tal cual, para que el servidor diga por qué), y un número, un importe, un día, una opción o un registro vacíos
  no van. `OperationFields` pinta con él cada campo, en el orden del modelo, con su etiqueta en el idioma de la persona
  y el control de su tipo: texto (`ion-input` con su longitud máxima y, de ejemplo, el que da el servidor o «opcional»
  si no es obligatorio), texto largo (`ion-textarea` que crece, para lo que el modelo guarda como texto largo), email y
  teléfono (con su teclado; bajo el teléfono, cómo se lee un número sin prefijo), número (`DecimalInput`: entero con
  `whole`, y una cifra con decimales con `thousands`), importe (`MoneyInput`, en la moneda de `money`), fecha, hora o
  día y hora (`DateField`, `TimeField`, `DateTimeField`), lista de opciones (`ion-select` en popover, que conserva un
  valor guardado que ya no está entre sus opciones), interruptor (`ion-toggle`) o el registro que nombra (un `Combo`
  que lo busca en la lista de sus registros, la que dice el servidor). Ningún texto lo rellena el navegador: el
  formulario es de otra persona, no de quien escribe. Mientras lee el modelo lo dice con un spinner; si no puede, lo
  dice con un `InlineFeedback` y «Reintentar»; sin campos, lo dice en una línea.
- **Úsalo cuando** una ficha (un alta o una edición) cabe en los controles de arriba: añadir un campo es cambiarlo solo
  en el servidor. Una ficha larga que reparte sus campos en partes (los de siempre a la vista y el resto detrás de «Más
  datos») pinta un `OperationFields` por parte con `only`. Los campos que un negocio añade a sus fichas se pintan con el
  mismo componente: la página arma su modelo con `operationFormOf`. Un campo que pide otro control (un `Combo` que
  busca de otra manera, un selector de color) se pinta en el slot `field-<nombre>`, que recibe el campo y su motivo.
- **No lo uses cuando** la pantalla tiene lógica propia (un campo que depende de otro, una maquetación a dos columnas,
  líneas) → su propia maquetación, con las reglas de `useOperationForm(…).rules`.
- **API:** `useOperationForm(operación)` → `model`, `status` (`loading`, `ready`, `error`), `error`, `rules`, `retry()`;
  `operationFormOf(modelo)` da lo mismo de un modelo que ya se tiene (una ref o una función que lo sigue).
  `OperationFields`: `form` (lo que devuelve cualquiera de los dos), `v-model` (los valores por nombre de campo, que la
  página empieza con `rules.blank()`; uno que aún no está enseña su valor por defecto), `testid` (cada control es
  `<testid>-<nombre>`), `fieldErrors` (los del slot de `FormModal`), `disabled` (los campos que se ven y no cambian, la
  clave de un registro que ya existe), `only` (los campos que pinta, en ese orden), `layout` (`stack`, uno debajo de
  otro; `grid`, tantos lado a lado como quepan y un texto largo a lo ancho, para la ficha de un registro en su página),
  `money` (la moneda de sus importes) y `labels` (el nombre de los registros que nombran sus valores, en una ficha que
  ya existe). `readable()` dice si todas sus cifras se pueden enviar: la que no es una cifra lo dice bajo su campo y la
  que se lee de dos maneras («1.250»), su propio campo; la página no guarda mientras no. El host dice una vez, al
  arrancar, cómo se lee el modelo:
  `configureOperationForms({ load: (client, operation) => client.api.call('base.operation.form', { operation }) })`
  (`load` recibe también el idioma de la página, el mismo en que contesta el servidor).
  `operationRules(modelo)` da las mismas reglas de un modelo que ya se tiene.
- **Ionic:** `ion-input`, `ion-textarea`, `ion-select`, `ion-select-option`, `ion-toggle`, `ion-spinner`, `ion-button`,
  con `DecimalInput`, `MoneyInput`, `Combo`, `DateField`, `TimeField`, `DateTimeField` e `InlineFeedback`.

### `SettingsFormFooter`
`import { SettingsFormFooter } from '@erplora/ui/components'`
- **Para qué sirve:** el final del formulario de una página de ajustes: el aviso del rechazo, el aviso de «guardado» y el botón Guardar, apagado sin cambios o mientras guarda. Como en `FormModal`, el aviso rojo no repite el motivo que ya dice un campo de la página debajo de sí; uno que no pinta ningún campo sigue en el aviso. Un «Guardar» rechazado, o que la propia página para, lleva a la vista el primer campo marcado, que puede quedar muy por encima del botón.
- **Úsalo cuando** una página de ajustes se guarda con `useSettingsForm`, que solo envía los campos tocados y no pisa lo que otro guardó.
- **No lo uses cuando** el formulario va en un diálogo → `FormModal`, que trae sus botones.
- **API:** props `settings` (lo que devuelve `useSettingsForm`), `testid`, `saveLabel`, `savedLabel`, `errorHeading`, `saveIcon`, `spinner`, `allowUnchanged`, `readonly`. Mientras `useSettingsForm` tiene algo que guardar, salir de la pantalla pregunta antes (`useUnsavedScreen`), sin nada más en la página, y lo descartado al salir se suelta en cuanto la página deja de verse: Ionic la deja montada debajo de la pantalla abierta encima y la enseña otra vez al volver a su dirección, que abre como está guardada (un guardado en camino no se deshace). Vale igual si el formulario está en un componente dentro de la página. Una página con dos campos que el servidor compara (la hora de inicio y la de fin, el aviso ámbar y el rojo) los da en `ranges` de `useSettingsForm`, con los nombres de su formulario (`ranges: [['calendar_start_hour', 'calendar_end_hour']]`): el motivo que dice bajo un extremo se quita también al cambiar el otro, con la misma regla que `ranges` de `FormModal`, y solo se envía el extremo cambiado.
- **Ionic:** `ion-button`, `ion-spinner`, con `InlineFeedback` y `HubIcon`.

### `useUnsavedScreen`, `unsavedOn`
`import { unsavedOn, useUnsavedScreen } from '@erplora/ui/shell'`
- **Para qué sirve:** que salir de una pantalla con cambios sin guardar pregunte antes «¿Descartar los cambios?» («Lo que has cambiado en esta pantalla no se ha guardado.», «Seguir editando» o «Descartar cambios»): con el Atrás de su barra, con el Atrás del sistema en Android (que pulsa ese mismo Atrás) y con cualquier otra salida de su ruta (el menú lateral, un enlace, una pestaña de la barra de abajo). «Seguir editando» deja la pantalla como estaba, con la barra de abajo en su pestaña, y la siguiente salida vuelve a preguntar; «Descartar cambios» sale, y la salida que empieza el Atrás no vuelve a preguntar. Sin cambios, sale al momento. Una pantalla con varias partes que guardan pregunta una sola vez. Si lo que se va es la página entera (el Atrás del navegador en la primera página de la visita, recargar, cerrar la pestaña), pregunta el navegador, con su propio aviso; en la aplicación instalada, no.
- **Úsalo cuando** una parte de una pantalla guarda con su propio «Guardar» lo que la persona cambia (un formulario de ajustes hecho a mano, un editor, una caja que guarda un secreto): se llama desde su `setup` con lo que dice si tiene cambios sin guardar. `useSettingsForm` ya lo llama.
- **No lo uses cuando** lo escrito vive en una ventana → `FormModal` con `canDismiss`, que pregunta lo mismo al tocar fuera, con Escape, la ✕, Cancelar y el Atrás del sistema; o cuando lo cambiado se guarda solo al momento.
- **API:** `useUnsavedScreen(dirty)`, con `dirty` una ref o una función que dice si hay cambios sin guardar. La pregunta la hace `AppTopbar`, que pintan todas las pantallas; fuera del `setup` de un componente no retiene nada. `unsavedOn(elemento)` dice si alguna parte de la pantalla de ese elemento (su `ion-page`) tiene cambios sin guardar ahora; lo usan las pruebas de una pantalla.

### `useAskBeforeUnload`, `leaveWithoutAsking`
`import { leaveWithoutAsking, useAskBeforeUnload } from '@erplora/ui/shell'`
- **Para qué sirve:** que el navegador pregunte, con su propio aviso, antes de irse de la página mientras quede algo sin guardar: recargar, cerrar la pestaña o el Atrás en la primera página de la visita. En la aplicación instalada no pregunta.
- **Úsalo cuando** lo escrito se guarda solo un momento después (un borrador): salir de la pantalla dentro de la app lo guarda y no hace falta preguntar, pero si la página se va antes, se pierde.
- **No lo uses cuando** la pantalla guarda con su propio «Guardar» → `useUnsavedScreen`, que ya lo incluye.
- **API:** `useAskBeforeUnload(unsaved)`, con `unsaved` una ref o una función que dice si queda algo sin guardar. Se llama desde un `setup` y deja de preguntar cuando el componente se va. `leaveWithoutAsking()` se llama justo antes de que la página se vaya sola, sin nadie delante que conteste (la caja que cierra la sesión por inactividad): desde ahí no pregunta nada. El cliente en vivo ya lo llama cuando la sesión termina.

### `SettingsNumberField`
`import { SettingsNumberField } from '@erplora/ui/components'`
- **Para qué sirve:** un campo numérico de una página de ajustes, ligado a `useSettingsForm`: un `DecimalInput` (nunca un campo `type="number"`) que pinta el valor del formulario y el error del servidor para ese campo. Lo escrito llega al formulario tal cual, y `useSettingsForm` envía como número lo que es un número entero, con sus miles leídos como los escribe el idioma de la página (`serverWhole`: «1.000» en español son mil); «5,5» en un campo de números enteros se envía tal cual y lo rechaza el servidor bajo el campo. Con `inputmode="decimal"`, al salir reescribe la cifra con la marca decimal de la página.
- **Úsalo cuando** un número (minutos, días, unidades) de una página de ajustes que usa `useSettingsForm`.
- **No lo uses cuando** es un importe → `MoneyInput`; es un número fuera de una página de ajustes → `DecimalInput`.
- **API:** props `settings`, `field`, `label`, `testid`, `helperText`, `inputmode` (`numeric`, un número entero; `decimal`, una cifra con decimales), `signed` (una cifra que puede ser negativa, como una coordenada: el botón ± de `DecimalInput`, con `data-testid` `<testid>-sign`, cambia su signo en el formulario), `disabled`.
- **Ionic:** `ion-input`, `ion-button` (vía `DecimalInput`).

### `Combo`
`import { Combo } from '@erplora/ui/components'`
- **Para qué sirve:** un campo que busca entre sus opciones mientras se escribe (contiene, sin acentos ni mayúsculas) o pregunta al servidor, con la opción de crear lo escrito.
- **Úsalo cuando** se elige uno entre muchos (clientes, productos, cuentas) o entre lo que responde el servidor.
- **No lo uses cuando** son pocas opciones fijas → `ion-select`; se filtra una columna de una lista → el filtro `lookup` de `DataTable`.
- **Ancho:** lo elegido se lee entero o, si no cabe, acaba en «…»; con un nombre de persona, dale la fila entera en el teléfono, porque el botón de quitar también ocupa.
- **API:** `v-model` (`{ id, label, hint? }` o `null`), `options` o `search(query)`, `label`, `ariaLabel` (nombra el campo y su lista sin etiqueta propia, cuando la fila ya la enseña, como «Asignada a» en `InboxAssignee`), `placeholder`, `emptyLabel` (lo que dice la lista cuando no tiene nada que ofrecer, ni sin escribir nada: «Todavía no hay profesionales reservables…»; un texto que solo deja fuera las opciones dice siempre «Sin coincidencias»), `errorText`, `helperText`, `allowCreate` (evento `create`), `clearable`, `debounce`, `disabled`, `testid`.
- **Ionic:** `ion-input`, `ion-popover`, `ion-item`, `ion-label`, `ion-button`, `ion-spinner`.

### `AllergenSelect`, `ALLERGEN_CODES`, `allergenName`, `formatAllergens`
`import { AllergenSelect, ALLERGEN_CODES, allergenName, formatAllergens } from '@erplora/ui/components'`
- **Para qué sirve:** marcar y desmarcar los catorce alérgenos de declaración obligatoria, cada uno por su nombre y en el orden del reglamento europeo. Los nombres salen en el idioma del negocio; los códigos estables viajan en `v-model` y siempre se emiten en el orden de la lista. `allergenName` traduce un código y `formatAllergens` escribe una selección con esos mismos nombres y orden, para fichas y líneas de detalle.
- **Úsalo cuando** un plato, producto o alergia de una persona declara cualquier subconjunto de esa lista cerrada.
- **No lo uses cuando** se elige una sola opción → `ion-select` o `Combo`; los alérgenos solo se enseñan → `AllergenRow`; son puntos de solo lectura → `CollapsibleChecklist`; la lista no es la de los catorce alérgenos.
- **API:** `v-model` (`AllergenCode[]`), `label`, `helperText`, `errorText`, `disabled`, `testid`; `ALLERGEN_CODES` fija los códigos y su orden, `allergenName(code, locale)` y `formatAllergens(codes, locale)` dan los textos. Es un `fieldset` con nombre, ayuda y error asociados; cada casilla se maneja con toque o teclado.
- **Ionic:** `ion-list`, `ion-item`, `ion-checkbox`, `ion-note`.

### `AllergenRow`
`import { AllergenRow } from '@erplora/ui/components'`
- **Para qué sirve:** la línea «Alérgenos: Gluten, Leche» debajo del nombre de un plato, una opción o una línea de la cuenta. Recibe los códigos en cualquier orden y los escribe por su nombre, en el orden de la lista y en el idioma del negocio; sin ninguno de los catorce no pinta nada, así que la página no necesita su propio `v-if`.
- **Úsalo cuando** se enseñan, de solo lectura, los alérgenos de algo cuyo nombre ya está en pantalla (la hoja de un grupo de suplementos, la línea del TPV); con `name` cuando la fila va separada de su nombre, como los platos de un menú («Paella · Alérgenos: Pescado»).
- **No lo uses cuando** se marcan o desmarcan → `AllergenSelect`; la ficha ya pone su propia etiqueta «Alérgenos» → `formatAllergens`; es la alergia de un cliente, que pide atención → `InlineFeedback`.
- **API:** props `codes` (los que no son de la lista se ignoran), `name`, `testid`. Es un `span` en bloque, que cabe dentro de una etiqueta, con texto secundario (`--ep-text-muted`) de 0,75 rem que parte las palabras largas. No es una tarjeta: es una línea de detalle dentro de la que la lleva.
- **Ionic:** ninguno.

### `MoneyInput`
`import { MoneyInput } from '@erplora/ui/components'`
- **Para qué sirve:** el único campo en el que se escribe un importe: teclado decimal, lee coma o punto y al salir lo reescribe en el formato de la página.
- **Úsalo cuando** un precio, un coste o cualquier importe; `signed` añade el botón ± para los negativos.
- **No lo uses cuando** es un porcentaje o una cantidad con decimales → `DecimalInput`; un número entero → `DecimalInput` con `whole`; solo se enseña el importe → `formatMoney`.
- **API:** `v-model` (el texto tal cual: al guardar se lee con `parseMoney` y un importe guardado se escribe con `moneyFieldText`), `label`, `testid`, `money` (`{ currency, decimals }`), `signed`, `errorText`, `helperText`, `showError`, `disabled`.
- **Ionic:** `ion-input`, `ion-button`.

### `DecimalInput`
`import { DecimalInput, readFigure, serverDecimal, serverWhole, decimalFieldText, twoWaysText } from '@erplora/ui/components'`
- **Para qué sirve:** el campo en el que se escribe una cifra que no es dinero: teclado decimal, lee la coma o el punto sea cual sea el idioma del dispositivo, también bajo cero («-3,7074»), y al salir la reescribe con la marca decimal de la página («7.50» → «7,5»); con `whole`, un número entero con el teclado numérico; con `thousands`, una cifra que puede ser grande: lee también los miles («1.250,75») y la que se puede leer de dos maneras («1.250» en español, «1,250» en inglés) lo dice bajo el campo en vez de adivinarla. Un campo `type="number"` tira la coma cuando el dispositivo está en inglés («5,2» se queda en 52 y «1,5» en 15).
- **Úsalo cuando** un porcentaje (un tipo de impuesto, una retención, una comisión), una cantidad con decimales o una coordenada (con `signed`); con `whole`, un número entero (minutos, plazas, un orden, un puerto); con `thousands`, una superficie, unos kilómetros, unas existencias o una cantidad por volumen.
- **No lo uses cuando** es un importe → `MoneyInput`; es un número de una página de ajustes → `SettingsNumberField`; se cambia una cantidad con − y + → `QuantityStepper`.
- **API:** `v-model` (el texto tal cual: al guardar se envía con `serverDecimal`, que da la cifra como la lee el servidor, `null` si está vacío y lo que no es una cifra tal cual, para que el servidor diga por qué bajo el campo; un decimal guardado se escribe con `decimalFieldText`, «21.00» → «21», «5.20» → «5,2»; con `whole`, se envía con `serverWhole(texto, idioma?)`, que da el número con sus miles leídos como los escribe el idioma de la página, el de `<html lang>` si no se le pasa («1.000» en español y «1,000» en inglés son mil: un número entero no tiene decimales con que confundirlos), `null` si está vacío y lo demás tal cual, «1,5» incluido, nunca otro número; con `thousands`, se lee con `readFigure(texto, idioma)`, que da la cifra como la lee el servidor, `null` si está vacío, o por qué no se puede enviar: `not_figure`, que lo dice la página, o `two_ways`, que ya lo dice el campo; un cuadro que no es un `DecimalInput`, como el valor de una condición que también puede ser un texto, lo dice con las mismas palabras con `twoWaysText(texto, idioma)`, que da la frase con las dos lecturas o `''` si la cifra se lee de una sola manera), `label` (sin ella, la página le da su nombre con `aria-label`, como una fila que ya dice su nombre al lado), `testid` (sin él, el `data-testid` que le pone la página), `errorText` (el mensaje del servidor, que gana al del campo), `helperText`, `disabled`, `whole`, `thousands`, `showError` (se intentó guardar: con `thousands`, la cifra dudosa lo dice sin salir del campo), `signed` (una cifra que puede ser negativa, como una longitud: un botón ± al final del campo, con `data-testid` `<testid>-sign`, le cambia el signo, porque el teclado decimal y el numérico del teléfono no tienen el menos; es el mismo botón que el de `MoneyInput`); lo demás (`name`, `placeholder`) pasa al `ion-input`.
- **Ionic:** `ion-input`, `ion-button`.

### `QuantityStepper`
`import { QuantityStepper } from '@erplora/ui/components'`
- **Para qué sirve:** cuántos de algo: uno menos, la cifra y uno más, con botones de 44 px que se tocan bien con el dedo. Solo pide (`change`, con la cantidad como la lee el servidor: «2», «0.532»); la cifra enseña lo que guarda la página, así que una cantidad rechazada vuelve sola. La cifra se enseña sin separar los miles («1500») y también se escribe, y lo escrito se lee como lo lee `DecimalInput`: en unidades enteras, con los miles del idioma de la página (`serverWhole`: «1.000» cajas en español son mil); con `decimals`, con `readFigure`, y la cifra que se puede leer de dos maneras («1.250» en español) se queda escrita, no pide nada y dice debajo las dos lecturas, con la frase de `twoWaysText`, del ancho del selector y sin moverlo, hasta que se escribe otra o se toca uno menos o uno más; escrita otra vez tal cual, sigue en duda, aunque el navegador no diga que el campo ha cambiado. Mientras guarda una cifra así se lo dice a la página en el acto (`unsettled`, `true` y después `false`, también al desmontarse), para que lo que sigue de la cifra (cobrar, enviar a cocina, añadir un plato) espere: si siguiera, iría con la cifra de antes; la cifra de dos lecturas no se borra aunque la página apague y encienda el selector para guardar otra cosa. Una cifra que la página pidió y rechazó con sus palabras (`errorText`) se queda escrita, con esas palabras debajo en el mismo sitio, hasta que la página las quita; mientras están, lo que se escribe se pide aunque sea la cifra que guarda la página, para que pueda quitarlas. Cuando aparece una de las dos frases, el selector con su frase se trae a la vista, moviendo solo lo necesario (`comeIntoView`, como el campo que marca `FormModal`): en una caja baja, la cuenta de un teléfono, la frase quedaba bajo su pie.
- **Úsalo cuando** se cambia cuántos de algo: la línea de una cuenta o de un pedido, un plato antes de añadirlo, una opción que se puede repetir.
- **No lo uses cuando** es un importe → `MoneyInput`; es un número de una página de ajustes → `SettingsNumberField`.
- **API:** `quantity` (número o texto decimal), `min` (0; uno menos espera ahí), `max` (uno más espera ahí), `decimals` (se escriben decimales, para un peso; si no, unidades enteras), `unit` (se enseña salvo «ud»), `disabled` (apagado; si la página lo apaga en cuanto recibe una cantidad, mientras la guarda, uno menos y uno más siguen contando desde la cantidad pedida y lo que cuentan se pide al acabar de guardar: dos toques rápidos al «+» piden dos más), `label`, `decreaseLabel`, `increaseLabel` (lo que lee un lector de pantalla; «Cantidad», «Uno menos» y «Uno más» por defecto), `errorText` (las palabras de la página para la cifra que pidió y rechazó), `testid` (`-minus`, `-field`, `-unit`, `-plus`, `-doubt`, la frase de las dos lecturas, y `-error`, las palabras de `errorText`, que el campo marca como inválidas y enlaza con `aria-describedby`); eventos `change` y `unsettled`.
- **Ionic:** `ion-button`.

### `ReorderList`
`import { ReorderList } from '@erplora/ui/components'`
- **Para qué sirve:** una tira de filas que la persona pone en orden: el asa arrastra y «Subir» / «Bajar» mueven una plaza (las categorías del TPV, los cursos de un menú). Solo dice el orden nuevo (`reorder`, la lista entera de ids); la página lo guarda y lo pinta de vuelta por `items`, así que un guardado rechazado deja el orden que la página tiene. El «Subir» de la primera fila y el «Bajar» de la última esperan, desactivados, y `disabled` bloquea la tira mientras se guarda.
- **Úsalo cuando** se reordena una lista entera de un golpe: las categorías del TPV, los cursos de un menú, las opciones de un plato.
- **No lo uses cuando** la lista se filtra, se pagina o lleva acciones por fila → `DataTable`; solo se enseña una lista sin cambiar su orden → `ion-list`.
- **API:** `items` (`{ id, label }[]`, el orden actual), `disabled`, `dragLabel`, `upLabel`, `downLabel` (lo que lee un lector de pantalla; «Arrastra para ordenar», «Subir» y «Bajar» por defecto), `testid` (`-row-`, `-drag-`, `-label-`, `-up-`, `-down-`, cada uno por id); evento `reorder` (la lista entera de ids en el orden nuevo).
- **Ionic:** `ion-reorder-group`, `ion-reorder`, `ion-button`.

### `ChoiceGroup`, `ChoiceButton`
`import { ChoiceButton, ChoiceGroup } from '@erplora/ui/components'`
- **Para qué sirve:** elegir de un toque una entre unas pocas opciones. `ChoiceButton` es cada opción: un botón grande (48 px de alto) que dice si es la elegida (`aria-pressed`), nunca envía un formulario y puede llevar una marca en su esquina; cada palabra se lee entera, sin partirse por ninguna letra ni con guion. `ChoiceGroup` es el conjunto: un grupo con nombre para el lector de pantalla y las opciones en filas que se reparten su ancho, tantas por fila como caben a 6,25 rem (tres en un teléfono, una fila en una tableta en vertical), así que cinco o seis opciones se reparten en filas iguales; una opción nunca es más estrecha que su palabra más larga («Transferencia» junto a «A crédito» y «Efectivo» en un teléfono): la que necesita más lo toma de las demás de su fila o pasa a la siguiente; debajo (`below`) va lo que abre la opción elegida (un importe que se teclea) o una nota, y deja su propio espacio con lo que sigue. Con `slide`, las opciones van en una sola línea, cada una del ancho de sus palabras, que se desliza de lado si no caben, y el grupo no deja espacio propio debajo: ocupa el alto de una fila donde falta sitio (la propina sobre el teclado de la hoja de cobro en un teléfono).
- **Úsalo cuando** se elige entre pocas opciones fijas que se ven todas a la vez: las propinas sugeridas del cobro, una duración, una hora libre.
- **No lo uses cuando** las opciones son muchas o salen del servidor sin límite → `Combo`; se cambia una cantidad → `QuantityStepper`; se cambia de vista o de pestaña → `ViewTabs`.
- **API:** `ChoiceGroup`: `label` (el nombre del grupo), `slide` (una sola línea que se desliza); slots por defecto (las opciones) y `below`. `ChoiceButton`: `pressed`, `marked` (la marca de la esquina; la página dice qué significa); lo demás (`disabled`, `data-testid`, `aria-label`, `click`) pasa al botón.
- **Ionic:** ninguno: un `button` nativo con los tokens `--ep-*`.

### `DateField`, `TimeField`, `DateTimeField`
`import { DateField, DateTimeField, TimeField } from '@erplora/ui/components'`
- **Para qué sirve:** el día o la hora de un formulario. Cerrado es un campo con contorno como los demás, de solo lectura (no abre el teclado), que enseña el valor en el idioma de la app («23/11/2026» o «11/23/2026»; «14:30» o «2:30 PM», la hora escrita igual que `formatTimeOfDay` en una lista, para que el campo y su fila se lean igual). Al primer toque, esté donde esté en la pantalla y sin que la página se mueva (como no abre el teclado, no se le hace sitio), o con Intro, Espacio o la flecha abajo, abre el calendario o la rueda de horas de Ionic (`ion-datetime`) en un `ion-popover` en el centro de la pantalla, entero con sus botones (también en una tableta en horizontal, esté donde esté el campo), con los colores de la paleta activa, el idioma de la app, la semana desde el día en que la empieza ese idioma y las 24 horas o AM/PM según el idioma; abajo, Aceptar y Cancelar, y Borrar si el campo no es obligatorio. El día que se toca (o se elige con Intro o Espacio) queda elegido y el calendario se cierra, sin pulsar Aceptar; moverse por los meses y los años no elige nada, y la rueda de horas se confirma con Aceptar. Cada toque a una flecha del calendario mueve un mes, también dos toques rápidos: el que llega mientras el calendario aún se desliza al mes del anterior espera a que llegue y entonces sigue. Cancelar, Escape o tocar fuera lo cierran sin cambiar el campo. Nunca el selector nativo del dispositivo, que pinta con sus colores y en su idioma.
  `DateTimeField` es la pareja de los dos, lado a lado (uno debajo del otro si no caben), para un instante: el día bajo la etiqueta del campo y la hora bajo «Hora».
- **Úsalo cuando** un formulario o una barra pide un día, una hora o un instante (día y hora).
- **No lo uses cuando** se filtra una lista por fechas → los filtros `date` y `daterange` de `DataTable`; solo se enseña la fecha → `formatDateTime`.
- **API:** `v-model` (`DateField`: `AAAA-MM-DD`; `TimeField`: `HH:MM`; `''` o `null` es sin valor, y Borrar deja `''`), `label`, `testid` (el del `ion-input`), `min` y `max` (en el mismo formato; sin `max`, el calendario de `DateField` llega hasta el 31/12/2100, como el de Android, y su lista de años ofrece también los que vienen), `minuteStep` (solo `TimeField`: los minutos cada tantos desde la hora en punto), `required` (sin Borrar), `disabled`, `errorText`, `helperText`, `name` (su nombre en el formulario y en un rechazo del servidor). Una hora del servidor (`09:00:00`) entra en un `TimeField` con `isoTime(value)` de `@erplora/ui/components` (`09:00`; `''` si no es una hora), nunca recortada a mano. Al elegir, el formulario que lo rodea oye un `input` nativo, como de un campo escrito: así `FormModal` quita la marca de un rechazo. Solo `DateField`: `compact` (control de una fila de filtros, que le da su estilo: sin contorno ni etiqueta pintada, que queda como su nombre accesible) y `placeholder` (lo que se lee mientras está vacío). `DateTimeField`: `v-model` `AAAA-MM-DDTHH:MM` (los segundos se ignoran; `''` mientras falte el día o la hora, y lo ya elegido sigue a la vista, con `data-incomplete` en el grupo: así la ventana que lo rodea sabe que hay algo elegido y pregunta «¿Descartar los cambios?» antes de cerrarse; el evento `incomplete(half)` avisa a la página cuando empieza y cuando deja de haber solo una mitad, para que un formulario cuyo instante es opcional no envíe una mitad como si estuviera vacío y diga bajo el campo qué falta), `label` (la del día y el nombre del grupo), `testid` (el del grupo; sus campos llevan `<testid>-date` y `<testid>-time`), `minuteStep`, `required`, `disabled`, `errorText` y `helperText` (bajo el día), `name` (en los dos campos) y `min` y `max` (`AAAA-MM-DDTHH:MM`: el calendario ofrece los días entre los dos, y la hora solo se limita el primero y el último de ellos).
- **Ionic:** `ion-input`, `ion-popover`, `ion-datetime`, con `HubIcon`.

### `OpenHours`
`import { OpenHours } from '@erplora/ui/components'`
- **Para qué sirve:** un tramo del horario de un negocio en una fila: cuándo abre, cuándo cierra y la ✕ que lo quita, de solo icono. Donde las dos horas no caben enteras una junto a otra (un teléfono, «12:00 PM»), la de cierre baja debajo de la de apertura.
- **Úsalo cuando** se edita el horario de apertura de un día, un `OpenHours` por tramo: el horario semanal y los días especiales (Horarios), el horario que enseña la página web.
- **No lo uses cuando** se elige una hora suelta → `TimeField`; un día y una hora → `DateTimeField`.
- **API:** `opens` y `closes` (`HH:MM`; las dos son obligatorias, sin Borrar), `opensLabel`, `closesLabel` y `removeLabel` (las palabras las pone la página), `opensTestid`, `closesTestid` y `removeTestid`, `keep` (el tramo no se puede quitar: el único del día), `error` (por qué se rechazó el tramo, debajo de la hora de cierre), `disabled`; eventos `opens(hora)`, `closes(hora)` y `remove`.
- **Ionic:** `ion-button`, con `TimeField` y `HubIcon`.

### `ColorInput`
`import { ColorInput } from '@erplora/ui/components'`
- **Para qué sirve:** un color de un formulario: una muestra que abre la paleta del sistema y el texto hexadecimal al lado.
- **Úsalo cuando** la persona elige un color libre (los colores de marca de su web).
- **No lo uses cuando** se escoge entre unos pocos colores fijos → `ion-select` o `ion-radio-group`.
- **API:** `v-model` (`#rrggbb` mientras el texto es un color; si no lo es, el texto tal como se escribe, para que el formulario sepa que ha cambiado y no lo dé por guardado; se marca al salir del campo), `label`, `disabled`, `testid`.
- **Ionic:** `ion-item`, `ion-input`, con el `<input type="color">` nativo.

### `ImageUpload`
`import { ImageUpload } from '@erplora/ui/components'`
- **Para qué sirve:** una imagen de un formulario (logotipo, portada): miniatura, el botón de subir («Elegir imagen» o «Cambiar imagen») y el de quitar, los dos de solo icono con su etiqueta como nombre accesible y título, con el tipo y el tamaño comprobados antes de subir.
- **Úsalo cuando** un campo guarda una sola imagen y la página la sube con su propia `upload(file)`.
- **No lo uses cuando** hacen falta varias imágenes o adjuntos → `FilePicker` con el botón de la pantalla.
- **API:** `v-model` (`{ id, url }` o `null`), `label`, `upload(file)` (sube y devuelve la imagen guardada), `accept`, `maxBytes` (5 MB), `disabled`, `testid`.
- **Ionic:** `ion-item`, `ion-thumbnail`, `ion-label`, `ion-note`, `ion-button`, `ion-spinner`.

### `FilePicker`
`import { FilePicker } from '@erplora/ui/components'`
- **Para qué sirve:** el campo de fichero detrás de un botón que adjunta, sube o importa. La pantalla pone su propio botón,
  llama a `open()` y oye los ficheros con `files`. En un ordenador o en un iPhone es el campo de siempre: `open()` abre el
  selector del sistema. En Android (en Chrome y en la app) abre antes una hoja de la app que pregunta de dónde viene el
  fichero, cada opción con su icono y su texto: «Hacer foto» (la cámara del aparato, en Chrome y en la app; su campo es
  siempre `accept="image/*"` con `capture`, porque la vista web de la app solo abre la cámara con ese tipo exacto y con
  otro abre las fotos), «Fotos» (el selector de fotos de Android), los sitios propios del proyecto que la carcasa le presta
  (`chrome.fileSources`; en el Hub, «Archivos del Hub») y «Archivos del dispositivo», que en un campo que admite fotos
  abre el explorador directamente sobre todos los ficheros (`showOpenFilePicker`) en vez del selector del sistema con
  cámara y fotos. Esa opción lleva debajo, más pequeña y atenuada y dentro de su nombre accesible, una segunda línea
  que dice cómo volver sin elegir («Se abre a pantalla completa. Para volver sin elegir, usa Atrás.»), porque el
  explorador de Android no tiene botón para volver; las demás, una sola línea. Solo enseña lo que admite el campo: uno sin imágenes (un Excel, un certificado) no lleva cámara ni
  fotos, y si queda una sola opción se abre sin hoja. Cada opción abre su pantalla en el mismo toque, como pide Chrome
  de Android. La hoja se cierra con «Cancelar», tocando fuera o con Atrás: mientras está abierta (o la ventana de un
  sitio propio) la dirección lleva `?attach=1`, que Atrás quita; al cerrarla de otra forma se vuelve atrás. El foco
  vuelve al botón que la abrió.
- **Úsalo cuando** un botón de la pantalla elige uno o varios ficheros del dispositivo.
- **No lo uses cuando** el campo es la imagen de un formulario → `ImageUpload`, que ya lo lleva; los ficheros llegan
  arrastrados desde el ordenador → `useFileDrop` o `fileDrop` de `DataTable`.
- **API:** `title` (lo que hace el campo, «Adjuntar»: el título de la hoja), `accept` (sintaxis de `<input accept>`;
  vacío, cualquier fichero), `multiple`, `capture` (un campo que solo hace la foto: abre la cámara él mismo, nunca la
  hoja), `appSources` (`false` donde la pantalla ya es ese sitio, como Archivos del Hub), `disabled`, `testid` (su campo
  de fichero; `-camera`, `-photos`, `-sheet`, `-option-<clave>` y `-cancel`); evento `files` (`File[]`, nunca vacío);
  `open()` expuesto. Una fuente de la carcasa es `FileSource` (`id`, `label`, `icon`, `window`): su ventana recibe
  `open`, `accept` y `multiple` (`FileSourceWindowProps`) y emite `update:open` y `files`. `acceptsFile(file, accept)`
  dice si un fichero cumple el `accept` de un campo.
- **Ionic:** `ion-modal` (hoja de alto automático), `ion-list`, `ion-item`, `ion-label`.

### `CopyField`
`import { CopyField } from '@erplora/ui/components'`
- **Para qué sirve:** una dirección para compartir (la de la página web del negocio, la de pedir para recoger) tal como se pega, con su botón de copiar al lado: solo el icono, con «Copiar enlace» como nombre accesible y título. Si el aparato no deja copiar (sin portapapeles o con el permiso denegado), debajo dice «No se pudo copiar el enlace: selecciónalo y cópialo a mano.», y la dirección sigue ahí para seleccionarla.
- **Úsalo cuando** la persona tiene que llevarse una dirección a otro sitio: su web, las redes, un mensaje.
- **No lo uses cuando** el valor es un secreto que se enseña una sola vez (una clave de la API): ese tiene su propio aviso.
- **API:** props `value` (lo que se copia) y `testid` (prefijo de `-url`, `-copy` y `-copy-error`); evento `copied` con la confirmación («Enlace copiado») en el idioma de la persona, para el toast de la página (`@copied="toastSuccess"`).
- **Ionic:** `ion-button`.

### `CopyLinkButton`
`import { CopyLinkButton } from '@erplora/ui/components'`
- **Para qué sirve:** «Copiar enlace» de un registro abierto: solo el icono del enlace, con «Copiar enlace» como nombre accesible y como título, que copia la dirección que se está viendo (la de la página del registro, o la de la lista con su ventana abierta) y lo dice con un toast, «Enlace copiado»; si el aparato no deja copiar (sin portapapeles o con el permiso denegado), el toast dice «No se pudo copiar el enlace.». Es una acción de la barra (`TopbarButton`): en el «⋮» de una pantalla estrecha es una fila con su icono y su texto.
- **Úsalo cuando** un registro abierto tiene dirección propia (ver «El registro abierto, con su dirección» en `DataTable`): en su página, en el slot `actions` de `AppPage`; en su ventana, con `copyLink` de `FormModal` o de `PaperModal`, que lo ponen junto al botón de cerrar.
- **No lo uses cuando** la dirección se enseña para seleccionarla o es una dirección pública que se lleva fuera (la web del negocio) → `CopyField`; un formulario de alta, que aún no tiene dirección.
- **API:** sin props; sus atributos (`data-testid`) van al botón.
- **Ionic:** `ion-button`, con `TopbarButton`.

### `PaperModal`
`import { PaperModal } from '@erplora/ui/components'`
- **Para qué sirve:** la ventana de un papel antes de imprimirlo o descargarlo: sin cabecera, el papel sobre fondo claro (centrado si es corto, con desplazamiento si es largo), la ✕ flotante de solo icono («Cerrar» como nombre accesible y título) y al pie los botones que pone la página. Mide lo que un tique (440 × 720 como mucho) o, con `sheet`, lo que una hoja A4. El papel solo existe mientras la ventana está abierta.
- **Úsalo cuando** la persona tiene que ver un papel antes de sacarlo: el tique de una venta (Ventas), la tarjeta de un QR o la hoja de las mesas (Pedidos online).
- **No lo uses cuando** la ventana es un formulario → `FormModal`.
- **API:** `v-model:open`, `label` (el nombre de la ventana para un lector de pantalla), `testid` (prefijo de `-modal`, `-close` y `-copy-link`), `sheet` (ancho de A4), `copyLink` (el papel está abierto con su dirección, como el tique de una venta en Ventas: «Copiar enlace», también de solo icono, junto a la ✕); slot por defecto (el papel) y slot `footer` (sus botones; varios en fila dentro de un `div.ep-paper-modal__actions`, que los hace iguales de anchos y, en un teléfono de menos de 390 px, los pone de tres en tres). Sus clases (`class`) van al `ion-modal` y son fijas: si una cambia, Vue escribe de nuevo el atributo entero y borra las de Ionic, y la ventana cerrada se queda encima de la pantalla.
- **Ionic:** `ion-modal`, `ion-content`, `ion-button`, `ion-footer`, `ion-toolbar`.

### `PrivacyNotice`
`import { PrivacyNotice } from '@erplora/ui/components'`
- **Para qué sirve:** el aviso breve de privacidad de una página pública: la frase de la página que dice quién usará
  los datos de la persona y, al final, el enlace a la política de privacidad, subrayado, para que no se distinga del
  texto solo por su color. El texto y el enlace llegan a AA en todas las superficies, en claro y en oscuro y con cada
  paleta (lo mide `PrivacyNotice.contrast.test.ts`). El enlace abre la política en otra pestaña y, en la app
  instalada, en el navegador del sistema (`openExternalLink`). No es una tarjeta: es una línea de letra pequeña.
- **Úsalo cuando** un formulario o un chat público pide datos a quien no tiene cuenta (reservar una cita, escribir a un
  negocio) y tiene que decir quién los trata.
- **No lo uses cuando** es el aviso de reCAPTCHA → la insignia de Google (`useRecaptcha`); es un aviso que pide algo
  a la persona → `InlineFeedback`.
- **API:** props `text` (la frase antes del enlace, con las palabras de la página: «Tus datos los usará … Lee la»),
  `linkLabel` («política de privacidad»), `href` y `testid`; la frase acaba en el enlace y un punto. Sin textos
  propios. Su sitio lo da la página con clases en el propio aviso (centrado bajo un chat, `ion-text-center`).
- **Ionic:** ninguno (un párrafo con su enlace y los tokens `--ep-*`).

## Texto: cómo se parte, encoge y recorta

Está dicho una sola vez, en `src/shell/theme/text.css`, que `createShell` carga antes que las demás hojas del tema.
Ningún otro fichero de la librería escribe `overflow-wrap`, `word-break` ni `line-break`: lo comprueba
`src/text-wrapping.test.ts`, con su lista corta de excepciones y el motivo de cada una. Un proyecto que
quiera mirar sus hojas y componentes usa el mismo comprobador, `saysWhereToBreak(texto, nombre)` de `@erplora/ui/testing`, que da
las líneas que lo escriben.

- **Por defecto, sin poner nada:** un texto se parte entre palabras, y por dentro de una solo si es más ancha que la
  línea entera (un correo, un enlace). El texto libre de una persona (un mensaje, una dirección, el nombre de un
  fichero) no necesita más; dentro de una fila flexible o de una rejilla, su caja lleva `min-width: 0` para ceder. No se
  usa `overflow-wrap: anywhere` ni `word-break: break-all`: dejan que la caja encoja por debajo de su palabra más larga,
  y un rótulo corto sale partido («Customer» / «s»).
- **`ep-text-words`, un rótulo corto** (un botón, una pastilla, una pestaña): cada palabra va siempre entera. Su caja
  tiene que medir al menos su palabra más larga; en una fila flexible no lleva `min-width: 0`, salvo que se recorte.
- **`ep-text-whole`, un dato entero** (un número, un importe, una fecha, el código de un documento): pasa entero a la
  línea siguiente y solo se parte por dentro si es más ancho que la línea. Donde nunca puede ser más ancho que la línea
  (una cifra en su columna) basta `white-space: nowrap`. Dentro de un texto ya traducido la pone `TextWithCodes`. No se
  cambia el guion por el de no separación (U+2011): el número copiado dejaría de encontrarse.
- **`ep-text-one-line` y `ep-text-two-lines`, un recorte elegido:** una línea o dos, y después «…». Ceden su sitio
  (`min-width: 0`) a lo que tienen al lado sin taparlo ni empujarlo. En una fila se elige a propósito uno de los dos, y
  solo si lo que se pierde no es lo que distingue una fila de otra y el texto entero se lee en otro sitio (su título, su
  ficha); si no, el texto va entero en las líneas que necesite.

La etiqueta de un `ion-select` con contorno y sin valor acaba antes de su flecha, con «…» si no cabe
(`src/shell/theme/polish.css`): la página no le hace sitio.

### `TextWithCodes`
`import { TextWithCodes } from '@erplora/ui/components'`
- **Para qué sirve:** pinta un texto ya escrito o traducido y mantiene entero cada número o código unido por un guion («20261231-0005», «FACT-2026-000001», «2026-12-31») y cada importe con su signo («-€2.53», «+€2.53»), que el navegador partiría tras el guion o el signo. Lo que se lee, lo que dice el lector de pantalla y lo que se copia no cambian. Una palabra unida por un guion y sin cifras («Fernández-Villaverde») se sigue partiendo por él, como en un texto impreso.
- **Úsalo cuando** un título, una frase o el concepto de una fila puede llevar el número de un documento y ocupa más de una línea. Ya lo usan `AppTopbar`, `FormModal`, `ConfirmDialog` (el título, el mensaje y las consecuencias), `StatusPill`, la tendencia de `StatCard`, el texto de una celda de `DataTable`, los avisos del centro de avisos y los toasts: la página les pasa su texto y nada más.
- **No lo uses cuando** el dato va solo en su elemento → la clase `ep-text-whole`; el texto va en una sola línea con «…» → no hace falta.
- **API:** prop `text`. Va dentro del elemento que da su estilo al texto (`<h2><TextWithCodes :text="…" /></h2>`), porque no pinta una caja propia.
- **Ionic:** ninguno.

## Cifras, importes y fechas

### `formatMoney`, `formatDateTime`, `formatTimeOfDay`, `formatTimeZone`, `formatQuantity`, `quantityWithUnit`, `orderTicketQuantity`, `formatPercent`, `decimalMark`, `dayIn`, `dayBefore`
`import { formatMoney, formatDateTime, formatTimeOfDay, formatTimeZone, formatQuantity, quantityWithUnit, orderTicketQuantity, formatPercent, decimalMark, dayIn, dayBefore } from '@erplora/ui/components'`
- **Para qué sirve:** la única forma de enseñar un importe (la unidad menor del servidor, en la moneda del negocio y con los miles siempre agrupados), una fecha y hora, una hora del reloj («6:00 PM», «18:00», la misma que `formatDateTime` escribe tras la fecha), una zona horaria (con el nombre con que se elige en erplora.com, «Canarias (hora de Europa occidental)»), una cantidad o un porcentaje (con el signo donde lo pone el idioma: «21%» en inglés, «21 %» en español), en el idioma de la persona.
- **Úsalo cuando** cualquier cifra, fecha o importe se pinta en una celda, una ficha o un resumen.
- **No lo uses cuando** se escribe el importe → `MoneyInput`; nunca `Intl` ni `toFixed` a mano en una página.
- **API:** `formatMoney(minor, locale, money?)` (sin `money`, un guion), `formatDateTime(value, locale?, options?)` (`timeZone`, la zona del negocio; `only`: `'time'`, la hora sola de un instante cuyo día ya dice la pantalla, «21:30»; `'day'`, el día solo, «30 nov 2026», y `'shortDay'`, en cifras, «30/11/26»; un día sin hora, `AAAA-MM-DD`, es el mismo en cualquier zona), `formatTimeOfDay(time, locale)` (`HH:MM` o `HH:MM:SS`; lo que no es una hora, tal cual; la misma que enseña un `TimeField`), `isoTime(value)` (el `HH:MM` de una hora del servidor, para un `TimeField`), `formatTimeZone(zone, locale, at?)` (la zona por su ciudad en el idioma de la persona, de CLDR, y el nombre de su hora, el mismo todo el año: «Madrid (hora de Europa central)»; donde CLDR no da a la ciudad un nombre propio, el final de la zona, «New York»; `at` solo elige el nombre en una zona que ha tenido varios; lo que no es una zona, tal cual), `formatQuantity(quantity, locale)`, `quantityWithUnit(quantity, unit, locale)` (la cantidad con su unidad, «0,532 kg»; una de unidades, `ud`, sin unidad), `orderTicketQuantity(quantity, unit, locale)` (la cantidad delante de un plato en una comanda: «2×» en unidades, «0,35 kg» al peso), `formatPercent(percent, locale, { decimals? })` (un número en tanto por ciento o el decimal del servidor, «21.00», con hasta dos decimales y ninguno que no haga falta; `decimals` fija cuántos, «21,00 %»; lo que no es un número, tal cual; ninguna página escribe el signo a mano), `decimalMark(locale)`. Para agrupar o comparar por días, no para enseñar: `dayIn(at, timeZone?)` (el día, `AAAA-MM-DD`, en que cae un instante en el reloj de la zona; sin ella, el del aparato) y `dayBefore(day)` (el día anterior en el calendario, sin que lo mueva un cambio de hora).
- **Ionic:** ninguno.

### `UsageMeter`
`import { UsageMeter } from '@erplora/ui/components'`
- **Para qué sirve:** una barra con etiqueta de cuánto se ha usado de un límite («Almacenamiento · 1,2 GB de 10 GB · 12 %»): verde, ámbar desde el 70 % y roja desde el 90 %.
- **Úsalo cuando** se enseña un consumo frente a su tope (almacenamiento, usuarios del plan).
- **No lo uses cuando** es el avance de una tarea → `ion-progress-bar`; es una cifra sin tope → `UsageCounter`.
- **API:** props `label`, `value` y `max`, o `percent`, `unit`, `tone`, `hint`, `size` (`sm`, `md`), `locale`.
- **Ionic:** ninguno (barra propia con `role="progressbar"`).

### `UsageCounter`
`import { UsageCounter } from '@erplora/ui/components'`
- **Para qué sirve:** una cifra grande con su etiqueta y una pista («Activos ayer 3»), en el formato del idioma de la persona.
- **Úsalo cuando** se ponen cifras de uso junto a un `UsageMeter`, dos o más en fila.
- **No lo uses cuando** es la cifra resumen de un panel de inicio, con tendencia o enlace → `StatCard`.
- **API:** props `label`, `value` (número o texto), `hint`, `locale`.
- **Ionic:** ninguno.

### `StatCard`
`import { StatCard } from '@erplora/ui/components'`
- **Para qué sirve:** la tarjeta de cifra, uno de los ocho tipos de tarjeta: la etiqueta, el valor grande y su icono, con una nota y una tendencia opcionales, en uno de los seis colores de datos (`--ep-data-1` a `--ep-data-6`, los mismos de los gráficos). Con destino, toda la tarjeta es un enlace: un solo foco y un solo toque. Con `pressed`, toda la tarjeta es un botón conmutador (`aria-pressed`) que elige lo que enseña una lista: la página la marca pulsada mientras la lista enseña lo suyo, con un anillo en la tinta de la tarjeta, que no depende solo del color. Pinta su carga, su vacío (sin valor: «—» y «No hay datos en este periodo») y su error, que conserva su propia acción, «Reintentar». Superficie opaca, nunca cristal.
- **Úsalo cuando** Inicio, un informe o una app enseñan sus cifras. La variante viva (el degradado del tono) es para la fila principal de 2 a 4 cifras: una sola fila, un tono por cifra y nunca dos filas vivas seguidas. La suave (la superficie, con el color en el icono) es para 5 cifras o más y para las filas secundarias. La misma medida lleva el mismo tono en todas las pantallas: Ventas 1, Tickets 2, Ticket medio 3, Mesas 4, Clientes 5, Inventario 6. Un estado (agotado, descuadre) no cambia el tono de la cifra: va aparte, con `status`.
- **No lo uses cuando** son cifras de uso junto a un `UsageMeter` → `UsageCounter`; el resumen de una zona del plano de mesas → `FloorSummary`.
- **API:** props `label`, `value` (el texto ya formateado con `formatMoney` o `formatQuantity`; sin valor, el vacío), `icon` (`juego:nombre` registrado), `tone` (1 a 6; 1 por defecto), `variant` (`soft` por defecto, o `live`), `note`, `trend` (`{ direction: 'up' | 'down' | 'flat', label, tone? }`: lo que sube va en verde y lo que baja en rojo, salvo que `tone` diga otra cosa), `status` (`{ tone: 'success' | 'warning' | 'danger', label }`: lo que le pasa a la cifra, «Agotado», «Descuadre»; es un `StatusPill` de ese tono con su icono, un círculo con visto, un triángulo o un círculo con exclamación, en la fila de abajo en lugar de la tendencia; el lector de pantalla lee su texto; solo con la cifra cargada; en la viva, la etiqueta lleva debajo la superficie de la tarjeta), `sparkline` (los últimos valores de la cifra, del más antiguo al más reciente: la minigráfica, una línea al pie de la tarjeta en su color, sin ejes y oculta al lector de pantalla, que ya lee la cifra y la tendencia; solo con la cifra cargada), `to`, `pressed` (la tarjeta es un botón conmutador, pulsado o no, que avisa con `press`; manda sobre `to` y, como él, solo con la cifra cargada o vacía), `loading`, `error`, `emptyLabel`, `testid`; eventos `retry` y `press`. Mientras carga y con error la tarjeta no abre ni elige nada, y la variante viva solo pinta una cifra: los demás estados van en la superficie. La cifra va siempre entera en una línea, nunca partida: encoge con la tarjeta hasta caber (el ancho de la tarjeta entre el que la tarjeta calcula para la cifra), sin pasar de su tamaño de siempre, así que un importe de siete u ocho cifras se lee entero también con dos tarjetas por fila en el teléfono. La fila es un `div` con la clase `ep-stat-grid`: cuatro tarjetas por fila a lo ancho y dos en la tableta y el teléfono. Con `ep-stat-grid--strip` es la franja de cifras sobre una lista, que pinta `StatStrip`: todas en una sola fila con tarjetas compactas y una cifra más pequeña; en el teléfono (la fila, de menos de 30 rem), cada cifra en su propia fila, la etiqueta al principio y el importe entero al final, sin icono. La fila es un contenedor con nombre, `ep-stat-row`, para que una tarjeta sepa cuántas comparten la fila. El aspecto vive en `src/shell/theme/stat-card.css`, que carga `createShell`, y el brandbook lo enseña con esa misma hoja.
- **Ionic:** `ion-skeleton-text` (la carga) e `ion-button` (Reintentar), con `HubIcon`, `StatusPill` (el estado), `RouterLink`, un `button` nativo (la tarjeta pulsable) y las clases `ep-surface` y `ep-icon-tile`.

### `StatStrip`
`import { StatStrip } from '@erplora/ui/components'`
- **Para qué sirve:** la franja de cifras sobre una lista (facturado, pendiente de cobro y vencido sobre las facturas; gastado, pendiente de pago y vencido sobre los gastos): un grupo con nombre para el lector de pantalla de tarjetas de cifra pulsables (`StatCard` con `pressed`) en la fila `ep-stat-grid ep-stat-grid--strip`. Sale pulsada la cifra de lo que enseña la lista; tocar otra pide elegirla y tocar otra vez la elegida, no elegir ninguna. La carga y el error son de la franja: los pinta cada tarjeta, y su «Reintentar» avisa una sola vez. En el teléfono, cada cifra en su fila, con el importe entero.
- **Úsalo cuando** las cifras resumen lo que enseña una lista de debajo y tocar una la filtra.
- **No lo uses cuando** son las cifras de Inicio o de un informe → `StatCard` en una fila `ep-stat-grid`; son pestañas entre dos listas → `ViewTabs`.
- **API:** props `label` (el nombre del grupo), `figures` (`StatStripFigure[]`: `key`, `label`, `value` ya formateado, `note`, `icon`, `tone`), `picked` (la `key` de lo que enseña la lista, o `null`), `loading`, `error`, `testid` (el de cada tarjeta es `<testid>-<key>`); eventos `pick` (la `key`, o `null` al tocar la elegida) y `retry`. La página pone sus textos, lee sus cifras y decide qué filtro elige cada una.
- **Ionic:** ninguno propio: `StatCard` y su hoja `stat-card.css`.

### `BarChart`
`import { BarChart } from '@erplora/ui/components'`
- **Para qué sirve:** valores por etiqueta (días, horas) en barras verticales sobre una escala redonda desde cero, una barra por serie lado a lado, en los colores de datos (`--ep-data-1` a `--ep-data-6`, los de `StatCard`). Con dos series o más, cada una lleva además su forma (rellena, con contorno, discontinua) y una leyenda las nombra; un valor bajo cero cuelga de la línea del cero y uno que falta no se dibuja. Debajo, la descripción en texto; para el lector de pantalla, la tabla con los mismos valores (el dibujo se le oculta). Pinta su carga, su vacío y su error con «Reintentar». SVG y CSS, sin librería.
- **Úsalo cuando** un informe o un panel compara importes o recuentos por día, semana o categoría, y hasta seis series.
- **No lo uses cuando** son valores a lo largo del tiempo continuo (horas de un día, días de un mes) → `LineChart`; un ranking de nombres con su valor → `BarList`; una sola cifra con su evolución → `StatCard` con `sparkline`.
- **API:** props `labels`, `series` (`{ label, values: (número o null)[], tone? }[]`: sin `tone`, la primera es la serie 1, la segunda la 2…; seis como mucho, más se agrupan antes en «Otros»), `description` (obligatoria: el pie y el nombre de la tabla), `format` (escribe los valores del eje y de la tabla, p. ej. `(v) => formatMoney(v, locale, money)`; por defecto, un número en el idioma de la persona), `highlight` (el índice de la etiqueta que se resalta, como el mes en curso: sus barras conservan el color de su serie y las demás pasan al gris pizarra del tono 6, su etiqueta va en negrita y nunca se salta, y la tabla marca su fila como la actual), `loading`, `error`, `emptyLabel`, `testid`; evento `retry`. El aspecto vive en `src/shell/theme/charts.css`, que carga `createShell`, y el brandbook lo enseña con esa misma hoja.
- **Ionic:** `ion-skeleton-text` (la carga) e `ion-button` (Reintentar), con `InlineFeedback` para el error.

### `LineChart`
`import { LineChart } from '@erplora/ui/components'`
- **Para qué sirve:** valores por etiqueta en líneas sobre una escala redonda desde cero, cada punto sobre el centro de su etiqueta; la primera serie lleva un sombreado suave hasta el cero y cada serie siguiente su propio trazo (discontinuo, punteado) además de su color, con una leyenda. Un valor que falta corta la línea. Descripción, tabla para el lector de pantalla y estados, como `BarChart`.
- **Úsalo cuando** se sigue una medida a lo largo del tiempo (las ventas por hora de hoy frente al mismo día de la semana anterior).
- **No lo uses cuando** se comparan categorías sueltas → `BarChart` o `BarList`.
- **API:** las mismas props y el mismo evento que `BarChart`, salvo `highlight`.
- **Ionic:** como `BarChart`.

### `BarList`
`import { BarList } from '@erplora/ui/components'`
- **Para qué sirve:** una lista ordenada de nombres, cada uno con su valor escrito y una barra tan larga como su parte del mayor (un valor bajo cero, por su tamaño y en rojo). La lista con nombres y valores es lo que lee el lector de pantalla; las barras son solo para la vista.
- **Úsalo cuando** se enseña un reparto o un ranking: ventas por canal, productos más vendidos, descuadres por caja.
- **No lo uses cuando** los valores van por días u horas → `BarChart` o `LineChart`; es el consumo frente a un tope → `UsageMeter`.
- **API:** props `items` (`{ label, value: número o null, text, tone? }[]`: `text` es el valor ya formateado por la página; sin valor, sin barra), `tone` (el de las filas que no piden uno; 1 por defecto), `description` (opcional, el pie), `loading`, `error`, `emptyLabel`, `testid`; evento `retry`. En un ancho estrecho (el teléfono), cada nombre ocupa todo el ancho y debajo van la barra y el valor. Un nombre largo («FOSTER FOOD ESPAÑA, S.A.») se lee entero en cualquier ancho, en las líneas que pida: nunca termina en «…», porque en una tableta no hay título que lo enseñe.
- **Ionic:** como `BarChart`.

## Estados y avisos

Hay tres tipos de aviso. Regla para elegir: se resuelve solo → toast; exige una acción y persiste → centro de avisos;
habla de un sitio concreto de la pantalla → en línea.

### `EmptyState`
`import { EmptyState } from '@erplora/ui/components'`
- **Para qué sirve:** decir que no hay datos, con un icono, un título, una frase y la acción para empezar.
- **Úsalo cuando** una pantalla o una sección aún no tiene nada que enseñar.
- **No lo uses cuando** la lista ya es un `DataTable` (su `emptyMessage` o su slot `empty`); no se pudo cargar → `InlineFeedback`.
- **API:** props `icon`, `heading`, `message`; slot `action` (bajo el texto, normalmente un `ion-button`) y slot por defecto.
- **Ionic:** `ion-icon`.

### `useFileDrop`, `FileDropOverlay`
`import { useFileDrop, FileDropOverlay } from '@erplora/ui/components'`
- **Para qué sirve:** que una pantalla reciba los ficheros que se arrastran desde el ordenador, como detrás de un modal. `useFileDrop(ancla, { enabled, onFiles })` escucha en la ventana solo mientras `enabled` está encendido y la página del ancla está a la vista (una página que Ionic guarda detrás no hace nada): con ficheros sobre cualquier punto de la pantalla, `dropping` se enciende, y al soltar llama a `onFiles` con todos; el navegador no abre nunca el fichero. Un arrastre que no lleva ficheros (mover una fila) no se toca, y el aviso no parpadea al pasar de un elemento a otro. Si dos están encendidos en la misma pantalla, recibe el primero. `FileDropOverlay` es el aviso: se pinta en el `body`, por encima de la barra lateral y la cabecera y por debajo de los toasts, oscurece y difumina toda la pantalla (`--ep-scrim`) y centra una tarjeta opaca con borde discontinuo, el icono de subir, `heading` y, si se da, `hint` (`role="status"`), sin quitarle el puntero a lo de debajo.
- **Úsalo cuando** la pantalla no es una lista (Archivos, con su árbol y su lista propia).
- **No lo uses cuando** la pantalla es una lista → `fileDrop` de `DataTable`, que ya lo usa.
- **API:** `useFileDrop(ancla, { enabled, onFiles })` → `{ dropping }`; `FileDropOverlay` con `heading`, `hint` y `testid`.
- **Ionic:** `ion-icon`.

### `toast`, `toastSuccess`, `toastError`, `toastWarning`, `toastInfo`, `dismissToast`
`import { toastSuccess, toastError, toast, dismissToast } from '@erplora/ui/shell'` (y `toastWarning`, `toastInfo`)
- **Para qué sirve:** aviso efímero de una acción (guardado, error, información pasajera). La pantalla solo pasa datos (`message`, `tone`, `duration`, `id`, `action`); nunca se monta un `ion-toast` ni se usa `toastController` directo.
- **Úsalo cuando** «Guardado», «No se pudo enviar» o un aviso con una acción («Deshacer») después de una orden.
- **No lo uses cuando** el aviso solo tiene sentido junto a lo que afecta → `InlineFeedback`; exige una acción hasta resolverse → el centro de avisos (`useActionCenter`).
- **API:** síncronas. `toast({ message, tone?, duration?, id?, action?: { label, run }, position?: 'bottom' | 'top' })` devuelve el id; `toastSuccess`, `toastError`, `toastInfo` y `toastWarning(message, options?)`; `dismissToast(id)` devuelve `false` si ya no estaba. Tonos `success`, `error`, `info` (por defecto) y `warning`; dura 3 s (éxito e info), 4 s (aviso) o 5 s (error), `duration: 0` lo deja fijo hasta cerrarlo y el mismo `id` sustituye al anterior. Sin `id`, el mismo aviso otra vez (las mismas palabras, el mismo tono y el mismo borde, sin acción) mientras el primero sigue en la pila ocupa su sitio y empieza su tiempo de nuevo: una acción repetida dice su resultado una sola vez.
- **Ionic:** `ion-button` (acción y cerrar), no `ion-toast`: los pinta la pila que el shell monta una sola vez, abajo y arriba en el centro. La de abajo se pone encima de la barra de abajo de la pantalla (su `ion-footer`, los botones al pie de una hoja) y, después, encima de cada control de la pantalla o de la hoja abierta que taparía (un botón, un campo, un interruptor, una fila que se abre); una hoja o una ventana que se está cerrando ya no cuenta, ni su pie ni sus controles, así que el aviso que da al cerrarse sale ya en el sitio de la página; la de arriba, debajo de los controles que taparía (los de la barra superior). Lo que hay debajo se mide como mide el navegador dónde cae un toque, así que la píldora de un aviso nunca se queda con el toque de un botón. Cada pila se aparta de su borde un tramo corto como mucho (120 px: lo que ocupa una barra de botones o el botón flotante del carrito), y nunca entra en la mitad de la pantalla de la otra pila; si en ese tramo no hay una franja libre de controles (un formulario que llena el teléfono, una lista o el TPV llenos), se queda en su borde y deja pasar el toque a lo que tiene debajo, salvo en sus propios botones («Deshacer», cerrar), que siguen tomando el suyo aunque queden encima de un control. Mientras un aviso sigue en pantalla, su pila se vuelve a colocar con la misma regla cada vez que cambia lo que tiene debajo: al entrar otra página, al abrirse o cerrarse una ventana, cuando la pantalla deja de desplazarse y cuando un control se enciende o se apaga (un «Guardar» apagado no recibe toques, y el aviso que estaba encima se aparta en cuanto se enciende); así un aviso fijo (`duration: 0`) que sigue al cambiar de pantalla no se queda con el toque de un botón de la nueva. Es una píldora de cristal con el más nuevo delante y hasta dos asomando detrás, que con el ratón, el foco o un toque se despliega en lista y para sus tiempos, y que se descarta deslizándola. El mensaje se lee entero, en las líneas que necesite, nunca cortado con «…»; uno más alto que la mitad de la pantalla se desplaza dentro de su aviso, que así no la tapa. Caben tres a la vista en cada borde. Con los tres ocupados, uno nuevo cierra el más antiguo de los que se van solos (con tiempo y sin acción), primero uno que no sea error, y uno que no es error nunca cierra un error. Si no hay ninguno que cerrar, un error entra igualmente y devuelve a la espera, con el tiempo que le quedaba, al más antiguo, primero uno que no sea error; cualquier otro aviso espera su turno, así que con los tres fijos o con acción uno que no es error espera. Cuando se libera un sitio entra primero el error que espera.

### `useActionCenter`, `useQuietActionNotices`, `connectActionCenter`
`import { useActionCenter, useQuietActionNotices } from '@erplora/ui/shell'`
- **Para qué sirve:** avisos permanentes que exigen que el usuario haga algo y siguen siendo verdad al recargar (factura sin pagar, datos fiscales que faltan). La app entrega una fuente de `ActionNotice`; no monta campana, tira fija ni banner propios. La campana los resume y abre su panel; un aviso nuevo llega como tarjeta bajo la barra superior, que sigue la regla de los toasts: baja por debajo de los controles de la pantalla o de la hoja abierta que taparía (las herramientas de una lista, los botones de su primera fila), un tramo corto como mucho (120 px) y nunca a la mitad de abajo; si en ese tramo no hay una franja libre de controles, se queda en su sitio y deja pasar el toque a lo que tiene debajo, salvo en sus propios botones (el de su acción y el que la manda a la campana). Mientras sigue en pantalla se vuelve a colocar igual cuando cambia lo que tiene debajo (otra página, una ventana, la pantalla que deja de desplazarse, un control que se enciende o se apaga). El ratón encima la detiene; un dedo, solo mientras toca: al levantarlo, se va a la campana a su tiempo. En cuanto su botón lleva a otra pantalla o a otro sitio, se va a la campana. Desde la tableta la campana con avisos es una píldora con el anillo del plazo, el número y el icono del aviso más grave; en el teléfono ocupa lo que un botón: el anillo con la campana y el número en una insignia sobre su esquina, del color del aviso más grave, sin el icono aparte (su nombre para el lector sigue diciendo la gravedad).
- **Úsalo cuando** el proyecto da la fuente de sus avisos a `createShell({ actionNotices })`: el shell pinta la campana en `AppTopbar`, la tarjeta de llegada y el panel. `useQuietActionNotices` silencia las llegadas del centro de avisos mientras hay un flujo delicado abierto (el cobro).
- **No lo uses cuando** confirma lo que la persona acaba de hacer → `toast`; solo tiene sentido junto a lo que afecta → `InlineFeedback`.
- **Piezas internas:** la campana (`ActionBell`), la tarjeta de llegada y el panel son piezas internas del centro de avisos y no se exportan; las monta el shell. Una app no las usa directamente.
- **API:** `actionNotices: () => ({ notices, failed, retry? })`, con avisos `{ id, severity, icon, label, title, body?, figure?, chip?, count?, due?, action?, secondary? }`, `severity` `danger`, `warning` o `info` y acciones `{ label, to | href | run }`; `useQuietActionNotices(active)`: mientras `active`, un aviso nuevo no tapa la pantalla y solo late la campana; `useActionCenter()` lee su estado y lo abre (`total`, `openPanel(id?)`…); `connectActionCenter(source)` lo llama el shell, no una pantalla.
- **Ionic:** `ion-button`, `ion-badge` e `ion-chip` en la campana; `ion-modal`, `ion-list` e `ion-item` en el panel.

### `Chime`, `CHIME_TONES`
`import { Chime, CHIME_TONES } from '@erplora/ui/shell'`
- **Para qué sirve:** el timbre de una pantalla: dos notas cortas hechas con Web Audio, sin fichero de sonido que descargar, con el tono y el volumen que se le piden. Si el navegador no deja sonar hasta que la persona toca la página (la política de reproducción automática de una pestaña de Chrome), espera al primer toque o tecla y desde ahí suena, y lo que llegó mientras esperaba suena una sola vez. El Safari del iPhone solo deja arrancar el audio dentro de un toque, y uno anterior no vale: por eso el `Chime` lo abre y lo arranca con el primer toque o tecla de la página desde que se crea, y un timbre que llega después suena al llegar. Se crea al montar la pantalla, no al llegar el primer aviso; sin Web Audio se queda callado y lo dice una vez en la consola, sin romper la pantalla. Abre un solo contexto de audio por `Chime`, para toda la sesión.
- **Úsalo cuando** una pantalla que se mira de lejos avisa con un sonido de que ha llegado algo: una comanda nueva en Cocina, un mensaje nuevo en el Chat.
- **No lo uses cuando** el aviso tiene que leerse → `toast` o el centro de avisos (`useActionCenter`); nunca un `<audio>` con un fichero.
- **API:** `new Chime()` una vez por pantalla y `chime.play({ tone, volume })`: `tone` es `chime` (por defecto), `bell` o `buzzer`, y uno desconocido suena como `chime`; `volume` va de 0 a 100, se recorta fuera de ese rango y 0 es silencio elegido. `CHIME_TONES` es la lista de tonos, para el selector de unos ajustes. Tipos `ChimeOptions` y `ChimeTone`.
- **Ionic:** ninguno.

### `useOnline`
`import { useOnline } from '@erplora/ui/components'`
- **Para qué sirve:** saber si el dispositivo tiene red (`navigator.onLine` y los eventos `online` y `offline` de la ventana) mientras vive el componente que lo pide, para avisar en cuanto se pierde, antes de que falle nada.
- **Úsalo cuando** una pantalla dice que está sin conexión («Reconectando…», una tecla que se apaga) o deja de ofrecer lo que necesita internet.
- **No lo uses cuando** hay que saber si contesta el servidor: con red, un servidor caído o una red que no sale a internet siguen dando `true`; eso lo dice el estado de `useLive` (`reconnecting`) o el error de la orden.
- **API:** `useOnline()` devuelve una ref de solo lectura, `true` con red; deja de escuchar al terminar su componente o su ámbito.

### `readDeviceSetting`, `writeDeviceSetting`
`import { readDeviceSetting, writeDeviceSetting } from '@erplora/ui/shell'`
- **Para qué sirve:** lo que recuerda este dispositivo, sea quien sea quien entre en él: el tamaño de la interfaz de Mi
  perfil (`setThemeScale` ya lo guarda) y si el menú lateral del Hub está recogido. Va en el `localStorage` del navegador con el prefijo `erplora.device.`, así que
  vale para el dispositivo y la dirección del negocio, y un almacenamiento que no deja guardar (bloqueado o lleno) no
  guarda nada y no rompe nada.
- **Úsalo cuando** el ajuste depende de la pantalla y no de la persona: un tamaño, un panel recogido.
- **No lo uses cuando** es una preferencia de la persona que la sigue a cualquier dispositivo (el idioma, el tema, la
  paleta): eso va en su perfil, por la API.
- **API:** `readDeviceSetting(name)` devuelve el texto guardado o `null`; `writeDeviceSetting(name, value)` lo guarda y
  devuelve si el dispositivo lo ha guardado (`false`: solo vale hasta recargar, y lo dice una vez en la consola).
- **Ionic:** ninguno.

### `InlineFeedback`
`import { InlineFeedback } from '@erplora/ui/components'`
- **Para qué sirve:** aviso contextual, pegado a un campo o a un bloque de la pantalla (validación, error de carga de una sección). No para confirmaciones ni para avisos globales.
- **Úsalo cuando** tiene que seguir visible mientras dure lo que dice: un error de carga con «Reintentar», un rechazo, una advertencia.
- **No lo uses cuando** confirma lo que la persona acaba de hacer → `toast`; exige una acción hasta resolverse → el centro de avisos (`useActionCenter`); pregunta algo → `useConfirm`.
- **API:** props `tone` (`info`, `success`, `warning`, `danger`, `neutral`), `heading`, `icon`, `dismissible` (evento `dismiss`), `role` (`status`, `alert`), `answers` (contesta a lo que la persona acaba de pulsar, que puede estar lejos: el aviso va a la vista al salir y cuando dice otra cosa; no se pone en lo que sale sin pulsar nada, como una lectura que falla); slot por defecto y slot `actions`.
- **Ionic:** `ion-icon`.

### `ConfirmDialog`, `useConfirm`
`import { ConfirmDialog, useConfirm } from '@erplora/ui/components'`
- **Para qué sirve:** pedir confirmación antes de una acción, con el aspecto de los demás diálogos; `useConfirm` es el atajo: `await confirm({ … })` devuelve `true` o `false` cuando el diálogo ya se ha cerrado, así que la ventana que se cierra con la respuesta devuelve la pantalla al lector de pantalla.
- **Úsalo cuando** se borra, se cancela o se hace algo irreversible; `ConfirmDialog` si el diálogo espera a la acción (`pending`, `error`) o pide escribir un texto (`requireText`).
- **No lo uses cuando** hay que rellenar campos → `FormModal`; solo se avisa → `toast` o `InlineFeedback`.
- **API:** `useConfirm().confirm({ title, message, tone, confirmLabel, consequences, requireText })`; el componente: `v-model:open`, `title`, `message`, `tone` (`danger`, `warning`, `primary`), `confirmLabel`, `consequences`, `requireText`, `pending`, `error`; eventos `confirm` (no cierra) y `cancel`.
- **Ionic:** `ion-modal` (es un `FormModal` con `role="alertdialog"`, no un `ion-alert`), `ion-input`.

### `StatusPill`
`import { StatusPill } from '@erplora/ui/components'`
- **Para qué sirve:** el estado de un registro en una etiqueta corta del color de su significado, con un punto que late si está en curso.
- **Úsalo cuando** el estado va en una celda, una ficha o una tarjeta (en una celda del `DataTable` no se corta ni se sale: si su columna no llega a medirla entera, parte entre palabras y, como último recurso, dentro de la palabra); los de negocio y factura del panel salen hechos con `businessStatusPill` e `invoiceStatusPill`.
- **No lo uses cuando** es una etiqueta sin estado (categoría, filtro) → `ion-chip`; el aviso necesita una frase → `InlineFeedback`.
- **API:** props `label`, `tone` (`success`, `info`, `warning`, `danger`, `neutral`), `dot`, `busy`, `size` (`sm`, `md`), `icon` (`juego:nombre` registrado: se pinta antes del texto en lugar del punto, como forma además del color, y el lector de pantalla no lo lee); slot por defecto en lugar de `label`. Sobre un fondo de color (una tarjeta de cifra viva), la página da con `--status-pill-surface` la superficie sobre la que va el tinte, para que se lea igual que sobre una tarjeta.
- **Ionic:** ninguno (HTML con los tokens `--ep-*`, contraste AA comprobado).

### `ReportProblemModal`
`import { ReportProblemModal } from '@erplora/ui/components'`
- **Para qué sirve:** «Informar de un problema» en un diálogo, sin salir de la app, con los textos y límites de la página del SaaS; al cerrarlo sin enviar guarda el borrador.
- **Úsalo cuando** la entrada «Informar de un problema» de un menú del Hub o del SaaS.
- **No lo uses cuando** es el formulario de otra cosa → `FormModal`.
- **API:** `v-model:open` y `send(report)`, con el que la página llama a su operación.
- **Ionic:** `ion-modal` (vía `FormModal`), `ion-input`, `ion-textarea`, `ion-button`.

## Identidad e iconos

### `UserAvatar`
`import { UserAvatar } from '@erplora/ui/components'`
- **Para qué sirve:** el avatar redondo de una persona: su foto o sus iniciales sobre un tono que es siempre el mismo para ella.
- **Úsalo cuando** la persona aparece en la cabecera de la barra lateral, en su perfil o en las filas de miembros.
- **No lo uses cuando** es el icono de una app o de una cosa → `HubIcon`; es la imagen de un producto → `ion-thumbnail`.
- **API:** props `name`, `email`, `src`, `size` (`sm`, `md`, `lg`, `xl`), `tone`, `decorative`.
- **Ionic:** ninguno.

### `HubIcon`
`import { HubIcon } from '@erplora/ui/shell'`
- **Para qué sirve:** pinta un icono horneado de cualquier juego (`ion:`, `lucide:`, `mdi:`, `material-symbols:`) a través de `ion-icon`, sin pedir nada a la red.
- **Úsalo cuando** cualquier icono de una plantilla; el nombre tiene que estar registrado en `src/shell/icons.ts` (los Ionicons) o en `src/shell/set-icons.ts` (los demás juegos).
- **No lo uses cuando** es un logotipo, una foto o una ilustración → `<img>`; nunca un SVG suelto.
- **API:** props `name` (`juego:nombre`), `label` (lo hace imagen con nombre accesible; sin él es decorativo), `decorative`; admite `slot` y `color` de Ionic.
- **Ionic:** `ion-icon`.

## Marco de página

### `AppPage`
`import { AppPage } from '@erplora/ui/shell'`
- **Para qué sirve:** el marco de toda pantalla: la barra superior con título, Atrás y acciones, un solo `ion-content` con los márgenes del shell y las pestañas de sección abajo. Las pestañas reparten el ancho por igual; la que tiene una palabra más larga toma lo que necesita y las demás le ceden el sitio, y la tira les da todo su ancho, sin márgenes ni huecos entre ellas, así que cinco caben enteras en un teléfono, también en uno de 320 px; solo si no caben ni así (más de cinco), la tira se desliza de lado dejando asomar la siguiente, y vuelve a enseñarlas todas enteras en cuanto la pantalla se ensancha lo bastante (al girar el teléfono). Una pestaña con ruta (`to`) que no llega a abrirse, porque una guarda se queda en la pantalla («Seguir editando») o porque el fichero de su pantalla no llega (sin conexión), deja marcada la de la pantalla que se ve, y otro toque lo vuelve a intentar. Su `ion-content` es la caja con la que una pantalla mide un alto (`cqh`), nunca la pantalla del dispositivo. Lo que cambia en la página con una ventana suya abierta (la lista que llega en lugar del vacío) se pinta en su sitio, y la ventana sigue respondiendo.
- **Úsalo cuando** siempre, como raíz de cada página de una app del Hub o del panel del SaaS.
- **No lo uses cuando** el contenido va en un diálogo → `FormModal`; nunca un `ion-page` o `ion-header` propios en una pantalla normal.
- **API:** props `title`, `backHref` (adónde va Atrás si no se llegó bajando desde otra pantalla; ver `AppTopbar`), `beforeBack` (lo que Atrás pregunta antes de salir: `false` deja la pantalla; para unos cambios sin guardar basta `useUnsavedScreen`, que la barra pregunta sola), `contentLayout` (`fluid`, `detail`, `detail-fill`, `fill` para una lista `DataTable fill`), `headingOnScreen`, `tabs` con `v-model:tab`, `tabsLabel`; slots por defecto, `actions` (en la barra; en una pantalla estrecha, al «⋮» de `AppTopbar` cuando no caben) y `footer`.
- **Ionic:** `ion-page`, `ion-content`, `ion-footer`, `ion-toolbar`, `ion-segment`, con `AppTopbar`.

### `AppTopbar`, `useTopbarMenu`, `useNarrowPage`, `useBarFolded`
`import { AppTopbar, useBarFolded, useNarrowPage, useTopbarMenu } from '@erplora/ui/shell'`
- **Para qué sirve:** la barra superior del shell: Atrás en el extremo izquierdo, el botón del menú a su lado (solo donde el shell pinta el menú lateral; sin sesión, o en una pantalla con su propio marco, queda oculto), título, sección, las acciones de la vista, «Mis apps» (con la barra lateral del Hub), la pieza de barra del proyecto (`chrome.topbar` de `createShell`, el botón del asistente), las piezas de barra de las apps (cada ruta marcada `meta.topbar`, como el botón del Chat, tras la del proyecto y en el orden de las rutas) y la campana del centro de avisos (con `createShell({ actionNotices })`). En una pantalla estrecha, de 767 px o menos de ancho (el teléfono, o la tableta con el panel del asistente acoplado al lado, que le deja unos 460 px), la derecha lleva como mucho dos botones y la campana es uno de ellos, del tamaño de un botón (su número, en una insignia sobre su esquina). Lo decide el ancho de la pantalla, no el de la ventana, y cambia en cuanto cambia ese ancho (al abrir o cerrar el panel, al girar la tableta). A cualquier ancho el título ocupa lo que pide su texto y queda centrado mientras cabe; cuando llega a los botones pasa a una segunda línea, siempre entre palabras, nunca a media palabra ni tras el guion de un número o un código («Factura FACT-2026-000001» baja el número entero), y solo pasadas dos líneas o en una palabra más ancha que su sitio termina en «…», con el título entero en su texto emergente.
- **Atrás:** el `ion-back-button` de Ionic, solo la flecha, con su nombre para el lector y al pasar el ratón. Con el Inicio del shell (el Hub) está en todas las pantallas salvo el Inicio y las de marco propio (`meta.chrome: false`, como la página pública de una factura), que solo la llevan si pasan `backHref`; sin él (el panel del SaaS), solo donde la pantalla pasa `backHref`. Vuelve a la pantalla desde la que se bajó y, si no se llegó bajando (enlace, recarga, menú lateral o «Mis apps»), a la pantalla de la que cuelga, que se deduce de la ruta (`/demo/items/:id/edit` → la ficha, una ficha → su lista, la raíz de una app → el Inicio) salvo que la página pase su `backHref`. La raíz de una app vuelve siempre al Inicio, y si la entrada anterior del historial ya es el destino, retrocede a ella en vez de repetirla. Si una parte de la pantalla tiene cambios sin guardar (`useUnsavedScreen`), pregunta antes de salir, y también lo pregunta cualquier otra salida de su ruta.
- **El «⋮»:** el «⋮» único de la barra en una pantalla estrecha. Cuando las acciones de la vista, «Mis apps», la pieza del proyecto y las de las apps (cada una cuenta como un botón, aunque su `v-if` la esconda) no caben junto a la campana, o la vista trae dos o más acciones, van todas a él, una fila cada una, con su texto al inicio junto a su icono, también cuando no cabe en una línea y pasa a la segunda; una app no pone su propio botón de «más». A cualquier ancho, las acciones de la vista van también a él, solas (Atrás, «Mis apps», las piezas y la campana se quedan donde están), mientras en la barra dejarían cortado el título (pasado de sus dos líneas, o con una palabra más ancha que su sitio) y plegarlas le da sitio: dos o más, o una con texto; una sola de solo icono se queda, porque el «⋮» ocuparía lo mismo. Así lo hace la barra de Android, que enseña una acción solo si cabe: en una tableta en vertical, más ancha que un teléfono, «Editar», «Hacer general» y «Desactivar» dejaban el nombre de una tarifa en «ZZA1…» sobre «Terra…», y en una pantalla táctil no hay texto emergente que lo lea. Plegadas, siguen así hasta que la barra se ensancha más que donde se plegaron (al girar la tableta, al cerrar el panel del asistente) o cambia el título, y entonces se vuelven a probar en la barra.
- **Úsalo cuando** una vista monta su propio `ion-page` y no puede usar `AppPage`; `useTopbarMenu` lo llama una acción de la barra que tiene que pintarse distinto dentro del «⋮» (la de solo icono es `TopbarButton`, que ya lo hace); una app pone su botón en la barra con una ruta marcada `meta.topbar` (ver «Fuera del catálogo»).
- **No lo uses cuando** es una pantalla normal → `AppPage`, que ya la pinta.
- **API:** props `title`, `section`, `backHref`, `beforeBack`, `titleIsHeading`; slot `actions`. `useNarrowPage()` devuelve una ref, `true` mientras la pantalla en la que está el componente que lo llama (su `ion-page`) mide 767 px o menos de ancho, con la misma medida con la que se pliega la barra: una pantalla que se coloca como en el teléfono lo usa en vez del ancho de la ventana. Lo llama la pantalla o una pieza suya, también una que aún no pinta nada (su `v-if` la deja fuera); la primera que lo llama mide y lo que esa pantalla pinta o abre comparte su respuesta, también lo que se pinta fuera de su `ion-page` (el contenido de un `ion-popover` o de un `ion-modal`, una fila del «⋮»). Sustituye a una consulta del ancho de la ventana sin más cambios; una pieza sin pantalla por encima nunca es estrecha. `useBarFolded()` devuelve una ref, `true` mientras las acciones de la vista están en el «⋮»: en una pantalla estrecha, y a cualquier ancho mientras en la barra dejarían cortado el título. Lo llama la página que pinta la barra, no una pieza suya, y con él baja al pie su botón principal («Guardar», «Emitir factura») a la vez que la barra se pliega, para que nunca quede escondido en el menú; decidirlo por el ancho (`useNarrowPage`) lo dejaba en el «⋮» de una tableta en vertical. `useTopbarMenu()` devuelve el menú cuando la pieza está listada en el «⋮» (`undefined` en la barra): la pieza se pinta entonces como fila con su nombre y abre lo suyo con `closeThen(action)`, que espera a que el menú se haya ido.
- **Ionic:** `ion-header`, `ion-toolbar`, `ion-buttons`, `ion-back-button`, `ion-menu-button`, `ion-title`, `ion-button`, `ion-popover`.

### `TopbarButton`
`import { TopbarButton } from '@erplora/ui/shell'`
- **Para qué sirve:** una acción de la barra cuyo icono se entiende solo (la papelera de un detalle, el asistente): en la barra, el icono solo, con su etiqueta como nombre accesible y como título; dentro del «⋮» de la barra en una pantalla estrecha, una fila con su icono y su texto, como las demás opciones de un menú, que actúa cuando el menú ya se ha ido (un diálogo abierto mientras el menú se va pierde el teclado).
- **Úsalo cuando** una acción va en el slot `actions` de `AppPage` (o de `AppTopbar`), o es la pieza de barra del proyecto, y su icono dice lo que hace.
- **No lo uses cuando** el icono no lo dice solo y no hay icono que la acompañe («Guardar», «Ver planes») → un `ion-button` con su texto (con un icono que la acompaña, `showLabel`); es una acción de una fila de lista → las acciones de `DataTable`.
- **API:** props `icon` (`juego:nombre` registrado), `label`, `color`, `pressed` (lo hace un interruptor que dice si está encendido con `aria-pressed`; sin él no lo dice), `showLabel` (para la acción cuyo icono no se entiende solo, como «Hacer general» de una tarifa: en la barra pinta también su texto junto al icono, sin título; en el «⋮» es la misma fila de siempre); evento `press`; sus demás atributos (`data-testid`, una clase) van al botón.
- **Ionic:** `ion-button`, con `HubIcon`.

### `ViewTabs`, `useViewQuery`
`import { useViewQuery, ViewTabs } from '@erplora/ui/components'`
- **Para qué sirve:** las pestañas de una vista: de 2 a 5 listas hermanas de una pantalla, partes del mismo asunto, de las que se ve una cada vez (en Banco, los cargos y los extractos; en la ficha de un cliente, sus datos, sus compras y sus pedidos). Es una tira encima de la tabla, a todo el ancho hasta 520 px, con botones de 48 px de alto. Si sus nombres no caben, la tira se desliza de lado entera, desde la primera pestaña, y al abrirse y al elegir una trae la elegida a la vista, como las pestañas desplazables de Material o de Ionic. La vista va en la dirección (`?view=<id>`): una recarga o un enlace abre la misma, y la primera, la vista por defecto, deja la dirección sin el parámetro.
- **Úsalo cuando** una pantalla enseña dos o más listas del mismo asunto: cada vista enseña una sola tabla completa.
- **No lo uses cuando** son las zonas del plano → `FloorZoneTabs`; se elige un valor → `ChoiceGroup`. Dos listas hermanas de una pantalla van aquí aunque cada una tenga nombre propio (en Tarifas, «Tarifas» y «Descuentos»), nunca en una entrada nueva de la navegación de la app (`tabs` de `AppPage`): el asistente toma las palabras de ese menú como nombres de la app. Nunca dentro de otras pestañas: la barra de `AppPage` es la navegación de la app y no cuenta como nivel, así que la pantalla de una de sus secciones sí puede llevarlas, pero no una vista que ya está dentro de otras.
- **La dirección:** `useViewQuery` lee la vista de `?view=` (si falta o no es una de las suyas, la primera) y la cambia con `router.replace`, nunca con `push`: Atrás sale de la pantalla en vez de recorrer sus vistas. Al cambiar de vista quita de la dirección todo menos los parámetros de `keep` (lo que comparten las vistas, como un día): la tabla que se deja se lleva su búsqueda, su página y su fila abierta. La tabla de la vista por defecto usa `route-query` sin prefijo y las demás `route-query="<id de la vista>"`, para que sus parámetros no se mezclen. Mientras la ruta es otra (la pantalla que Ionic deja montada debajo), no se mueve. Sin router enseña la primera.
- **API:** `ViewTabs`: props `views` (`ViewTab[]`: `id` y `label`, el texto ya traducido por la página), `label` (el nombre de la tira para el lector de pantalla), `testid` (el de la tira; cada botón lleva `<testid>-<id>`) y `v-model` (el id de la vista); solo avisa cuando la vista cambia y es una de las suyas. `useViewQuery(views, { param, keep })`: `views` son los ids (también una ref o un getter; la primera es la de por defecto), `param` el nombre del parámetro (`view`) y `keep` los que se conservan; devuelve `view`, que va al `v-model`, y `show(id)`, que cambia la vista desde código y no hace nada si ya es la que se ve. Sin textos propios.
- **Ionic:** `ion-segment` desplazable, `ion-segment-button`, `ion-label`.

### `useSystemBack`, `askSystemBack`, `SHELL_BACK_EVENT`, `BACK_LAYER_EVENT`
`import { askSystemBack, BACK_LAYER_EVENT, SHELL_BACK_EVENT, useSystemBack } from '@erplora/ui/shell'`
- **Para qué sirve:** que el Atrás del sistema en la app de Android, y el del navegador, cierren una capa propia de la pantalla, una que no es una ventana de Ionic y que el shell no ve: el panel de filtros de `DataTable`, el cajón de la cuenta del TPV en el teléfono, la conversación de la Bandeja sobre su lista. En cada pulsación el shell lanza en `window` el aviso cancelable `erplora:back` (`SHELL_BACK_EVENT`); la capa abierta más arriba (la última que se abrió) se cierra y lo cancela, y la pantalla se queda. Sin nada abierto, el Atrás es el del shell. Solo cuentan las capas de la pantalla a la vista: la que Ionic deja montada debajo no se lleva el Atrás de la de encima.
- **Úsalo cuando** una pieza abre algo encima de la pantalla sin `ion-modal`, `ion-popover` ni `ion-menu` (que el shell ya cierra solo).
- **No lo uses cuando** es una ventana de Ionic → el shell la cierra; es salir de la pantalla → la flecha de `AppTopbar`.
- **API:** `useSystemBack(open, close, { browser })`, desde el `setup` de un componente: mientras `open` (ref o función) es `true`, el Atrás llama a `close`, una pulsación por capa. `browser` (valor, ref o función; `true` por defecto) dice si también la cierra el Atrás del navegador: `false` en una capa que ya tiene su paso en la dirección, que ese Atrás deshace solo, o en un panel que convive con la pantalla. `askSystemBack({ from })` es la pregunta que lanza el shell (`from`: `'system'`, por defecto, o `'browser'`) y devuelve `true` si una capa se cerró. `SHELL_BACK_EVENT` es el nombre del aviso. `BACK_LAYER_EVENT` (`erplora:back-layer`) es el que lanza una capa en `window` al abrirse, si el Atrás del navegador es para ella: con él, el proyecto añade un paso al historial cuando la página es la primera de la visita y ese Atrás se iría sin preguntar.
- **Ionic:** ninguno.

### `WebOnly`, `vWebOnly`
`import { WebOnly, vWebOnly } from '@erplora/ui/shell'`
- **Para qué sirve:** enseñar lo que vende (precios, cambiar de plan, pagar) solo en la web; en la app ni llega al DOM y el slot `app` dice cómo hacerlo desde un navegador.
- **Úsalo cuando** un bloque de compra o de pago está en una pantalla que también se ve dentro de la app.
- **No lo uses cuando** es una ruta entera → `meta.webOnly` de la ruta; un solo elemento que debe seguir en el DOM → la directiva `v-web-only`.
- **API:** slots por defecto (solo en la web) y `app` (solo en la app); `v-web-only` lo muestra u oculta como `v-show`.
- **Ionic:** ninguno.

## Plano de mesas

Son piezas de presentación: reciben cada mesa con sus textos ya escritos en el idioma de la persona (`FloorTable`:
número, estado, plazas, reserva, tiempo, el importe de la cuenta de una mesa ocupada, si se ha pedido una de sus cuentas y
la frase entera para un lector de pantalla) y avisan de la que se elige; los
datos y las órdenes son de la app. `FLOOR_STATUS_ICONS` y `FLOOR_STAT_ICONS` dan el icono de cada estado y de cada cifra.
Una mesa ocupada con `billRequested` (la marca es de una de sus cuentas, no de la mesa) se pinta de un color propio,
`--ep-bill-requested` (el violeta de la tercera serie de datos y, con la paleta «Violeta», cuyo primario también es
violeta, el verde azulado de la cuarta), lejos del de cualquier otro estado y del ámbar y el rojo del tiempo en todas las
paletas, en claro y en oscuro; el plano y la tarjeta del teléfono usan ese mismo token. Su estado lleva el icono
de la cuenta (`ion:receipt-outline`) en lugar del suyo; el texto lo escribe la página: «Cuenta pedida» en `statusLabel`,
`caption` y `accessible`. En una mesa libre, reservada o bloqueada la marca no pinta nada.

### `TableGlyph`
`import { TableGlyph } from '@erplora/ui/components'`
- **Para qué sirve:** el dibujo de una mesa cuadrada, redonda o rectangular: una silla por plaza alrededor (en una mesa alargada, en sus lados largos), llenas según los comensales (en proporción por encima de doce plazas), y en una mesa ocupada el arco del tiempo que lleva. Es decorativo: el nombre lo dice quien lo contiene.
- **Úsalo cuando** una mesa se dibuja fuera del plano, como en el selector de mesas del TPV; `variant="mini"` dibuja también la mesa en su forma y su estado.
- **No lo uses cuando** la mesa va en el plano → `FloorTile`, que ya la dibuja; en el teléfono → `FloorCards`.
- **API:** props `table` (`FloorGlyphTable`: `status`, `shape`, `capacity`, `guests`, `ratio`, `tone`, `progress` de 0 a 100 y `billRequested` opcional, que en una mesa ocupada pinta la mesa, las sillas y el arco del color de la cuenta pedida, salvo el ámbar y el rojo del tiempo) y `variant` (`plan`, `mini`).
- **Ionic:** ninguno (HTML y SVG con los tokens del tema).

### `FloorTile`
`import { FloorTile } from '@erplora/ui/components'`
- **Para qué sirve:** la mesa del plano, en su sitio y a su tamaño: el número y una línea dentro (el tiempo, la hora de la reserva o el estado), las sillas y el arco alrededor, y debajo su etiqueta: el estado con las plazas y, en la siguiente, de quién es la reserva, con el nombre entero en las líneas que pida, y su hora si no va ya dentro; en una mesa ocupada, el importe de la cuenta y, debajo, solo la hora de su próxima reserva con el icono del reloj (de quién es lo dicen su nombre accesible y la ventana de la mesa, que pinta la página). Con la cuenta pedida, la mesa entera va del color de la cuenta pedida y su estado lleva el icono de la cuenta, sin quitar el número, el tiempo, los comensales ni el importe. Es la pieza que se arrastra al editar el plano: queda fuera de los tipos de tarjeta.
- **Úsalo cuando** se pinta el plano de una zona en tableta y escritorio.
- **No lo uses cuando** es el teléfono → `FloorCards`; la mesa se dibuja sin plano → `TableGlyph`.
- **API:** props `table` (`FloorTable`; su `amount` opcional es el importe ya escrito con `formatMoney` y solo se pinta en una mesa ocupada: libre, reservada, bloqueada o sin dato, no pinta nada; su `billRequested` opcional, igual, solo en una mesa ocupada, que lleva entonces `data-bill="requested"`), `box` (`FloorBox`: `x`, `y`, `width`, `height` en px, `slot`, el ancho de su sitio y el límite de su etiqueta, y `unit`, el lado de la mesa de siempre de ese plano, igual para todas sus mesas), `inactiveLabel` (la apaga en gris con su nota), `editing` (se agarra para moverla), `dragging` (levantada mientras se arrastra), `compact` (el plano no cabe con las etiquetas a un tamaño que se lea: la mesa va sin la de debajo, ni la nota de apagada, y su nombre accesible y su título dicen lo que diría). El número, la línea de dentro, la etiqueta, las sillas y el arco salen del tamaño que pide `unit` y no del ancho ni del alto de la mesa: una mesa ancha, alta o grande se lee igual que las demás. Un texto solo encoge, o el número se parte en dos líneas, cuando no cabe en su mesa, y la línea de dentro no se pinta si no cabe a 9 px; el número, siempre. Mientras se elige un destino, `table.pickable` la marca (`true`) o la atenúa y la deja fuera de alcance (`false`). No emite eventos: el plano escucha el toque, el teclado y el arrastre sobre ella.
- **Ionic:** ninguno (un `<button>` propio por mesa), con `TableGlyph` y `HubIcon`.

### `FloorCards`, `FloorCard`
`import { FloorCards } from '@erplora/ui/components'` (y `FloorCard`, la tarjeta suelta)
- **Para qué sirve:** las mesas en el teléfono, dos por fila y ordenadas por número, en una lista con nombre. Cada `FloorCard` es una baldosa táctil: una superficie con un único toque, sin botones ni acciones dentro, con el dibujo de la mesa, el número con sus plazas y el estado escrito con su tiempo y, en una mesa ocupada, el importe de su cuenta (si no cabe al lado, baja debajo del tiempo); una reserva lleva su nombre y su hora debajo, a todo el ancho de la tarjeta, para que el nombre se lea entero; borde del color de su estado (discontinuo si está reservada) y contorno primario cuando es destino. Con la cuenta pedida, el número, el estado (con el icono de la cuenta delante) y el borde van del color de la cuenta pedida.
- **Úsalo cuando** el plano de mesas se ve en un teléfono.
- **No lo uses cuando** hay sitio para el plano → `FloorTile`; la tarjeta es de otra cosa: aún no hay baldosa táctil genérica, y se avisa antes de maquetar una.
- **API:** `FloorCards`: props `tables` (`FloorTable[]`) y `label` (el nombre de la lista); eventos `select(id)` y `actions(id)`. `FloorCard`: prop `table` (su `amount` y su `billRequested`, como en `FloorTile`); evento `select(id)` al tocarla y `actions(id)` al mantenerla pulsada (`useLongPress`; también con el clic derecho o la tecla de menú, sin el menú del navegador); ninguno de los dos sale de una mesa con `pickable: false` (atenuada y anunciada como no disponible, nunca apagada).
- **Ionic:** `ion-card` con `button` (al menos 112 px de alto, superficie opaca y nunca cristal), con `TableGlyph`.

### `useLongPress`
`import { useLongPress } from '@erplora/ui/components'`
- **Para qué sirve:** abrir las acciones de una pieza al mantenerla pulsada con el dedo, igual en todos los navegadores: a los 500 ms, sin levantar el dedo y también en el iPhone y el iPad, donde el navegador no manda `contextmenu`. Al soltar no cuenta además como un toque, y en Android, que sí lo manda, se abre una sola vez.
- **Úsalo cuando** una pieza que ya se toca ofrece más acciones al mantenerla pulsada, como una mesa del plano.
- **No lo uses cuando** la pulsación larga coge algo para moverlo → el arrastre de esa pantalla; las acciones caben a la vista → un botón o el «⋮» de la fila.
- **API:** `const press = useLongPress<T>((pieza) => …)` y, en cada pieza, `v-on="press(pieza)"`, junto a su `@click` de siempre. Arrastrar más de 10 px, desplazar la página o apoyar otro dedo lo cancela; el clic derecho y la tecla de menú abren lo mismo al momento, sin el menú del navegador. La pieza lleva además en su estilo `user-select: none` y `-webkit-touch-callout: none`, para que el iPhone no seleccione su texto.
- **Ionic:** ninguno.

### `FloorSkeleton`
`import { FloorSkeleton } from '@erplora/ui/components'`
- **Para qué sirve:** lo que ocupa el sitio del plano mientras carga: mesas de las dos formas con brillo, o en el teléfono tarjetas dos por fila, con un nombre para el lector de pantalla.
- **Úsalo cuando** el plano o sus tarjetas aún no han llegado.
- **No lo uses cuando** la carga es de una lista → el `loading` de `DataTable`; no se pudo cargar → `InlineFeedback`.
- **API:** props `label` (lo que se anuncia) y `variant` (`plan`, `cards`).
- **Ionic:** `ion-skeleton-text`.

### `FloorSummary`
`import { FloorSummary } from '@erplora/ui/components'`
- **Para qué sirve:** el resumen de una zona: su nombre en su color, cuántas mesas están ocupadas y cada cifra (libres, ocupadas, reservadas, comensales) con su icono. En una pantalla estrecha (`useNarrowPage`: el teléfono, o la tableta con el panel del asistente abierto) se queda en las cuatro cifras, sin la zona ni los iconos, para que quepan enteras.
- **Úsalo cuando** encabeza el plano de la zona elegida.
- **No lo uses cuando** son cifras de uso de un plan → `UsageCounter`.
- **API:** props `label` (el nombre de la sección), `title`, `subtitle`, `color` (el nombre de un color de Ionic; sin él, `primary`), `stats` (`FloorStat[]`: `key`, `value`, `label`). `zoneColor(color)` da el color CSS de una zona.
- **Ionic:** ninguno; `HubIcon`.

### `FloorZoneTabs`
`import { FloorZoneTabs } from '@erplora/ui/components'`
- **Para qué sirve:** las pestañas de las zonas del plano, cada una con un punto de su color y, si se le dan, sus mesas ocupadas sobre las que están en servicio; la tira se desplaza y difumina el borde que tiene más zonas detrás.
- **Úsalo cuando** el plano tiene más de una zona y se elige cuál ver, o en cualquier pantalla que enseña las mesas de una zona (elegir mesa en el TPV), donde la pestaña puede ir sin cifras.
- **No lo uses cuando** son las secciones de la app → `tabs` de `AppPage`; son dos listas hermanas de una pantalla → `ViewTabs`.
- **API:** props `zones` (`FloorZoneTab[]`: `id`, `name`, `color`, `testid` y, juntas o ninguna, las cifras `occupied`, `total` y `said`; sin ellas la pestaña solo nombra la zona), `active` (el id o `null`, que no marca ninguna), `label` (el nombre de la tira para el lector de pantalla); evento `change(zoneId)`. `useScrollEdges(element)` dice qué bordes de una caja con desplazamiento tienen más contenido detrás, para el mismo difuminado, y los vuelve a medir por sí mismo cuando la caja se desplaza, cambia de tamaño o cambia lo que lleva dentro (pestañas que llegan después de pintarla o que crecen al dibujarse).
- **Ionic:** `ion-segment` desplazable, `ion-segment-button`, `ion-label`.

### `FloorPartyChoice`
`import { FloorPartyChoice, FLOOR_WALK_IN } from '@erplora/ui/components'`
- **Para qué sirve:** al sentar a un grupo en una mesa que sus reservas pintan Reservada, preguntar de quién es: la pregunta, un botón por reserva (en el orden que le da la página, la más temprana primero) y uno último «Sin reserva». Así se gasta solo la retención de la reserva elegida, y esa reserva queda Sentada con la cuenta; con «Sin reserva», ninguna.
- **Úsalo cuando** se sienta a un grupo en una mesa Reservada, desde la ventana de la mesa del plano o desde «Elegir mesa» del TPV.
- **No lo uses cuando** se elige un valor (una duración, una propina) → `ChoiceGroup`; la mesa no tiene reservas que la pinten (una apartada a mano no pregunta nada).
- **API:** props `question` (la pregunta), `parties` (`FloorParty[]`: `id`, el de la reserva, y `text`, la reserva escrita por la página: «Ana · 19:00 · 2 pax»), `walkIn` (las palabras del último botón), `testid` (ganchos `<testid>-question`, `<testid>-<id de la reserva>` y `<testid>-walk-in`) y `pending` (la elección cuyo asiento va en camino: todas se apagan y esa lleva la rueda); evento `pick(choice)`, con el id de la reserva o `FLOOR_WALK_IN`. Es un grupo con nombre para el lector de pantalla: su pregunta.
- **Ionic:** `ion-button` (bloque, contorno), `ion-spinner`.

## Papel impreso

### `PaperQrImage`
`import { PaperQrImage } from '@erplora/ui/components'`
- **Para qué sirve:** el código QR de un papel que se imprime (el tique, la factura A4), a 35 mm de lado. El QR de VeriFactu tiene que medir de 30 a 40 mm de punto negro a punto negro (Orden HAC/1177/2024, art. 21.1); la imagen trae un margen blanco de dos módulos por lado que no cuenta, y el código queda en 32 a 33 mm. Todos los QR de un papel llevan el mismo tamaño.
- **Úsalo cuando** un papel imprimible lleva un QR: el de VeriFactu o el de pedir la factura completa.
- **No lo uses cuando** el QR se lee en la pantalla (el de abrir la app en el móvil) o es una hoja de QR para recortar, con su propio tamaño.
- **API:** props `src` (la imagen, una URL `data:`) y `alt` (qué es el código, para quien no lo ve). El papel solo le pone el hueco alrededor, con su clase.
- **Ionic:** ninguno (un `img`).

## Vídeo

### `YouTubeEmbed`
`import { YouTubeEmbed } from '@erplora/ui/components'`
- **Para qué sirve:** un vídeo de YouTube que no pide nada a Google hasta pulsarlo: antes solo pinta un póster propio, con el título, la duración y el aviso de que se carga desde YouTube (el botón de reproducir, centrado mientras el título cabe encima y debajo de él cuando no, nunca lo tapa); al pulsar, el reproductor `youtube-nocookie` en línea, con todos sus controles y la pantalla completa, a todo el ancho y en 16:9. Su logo y su título abren el vídeo en YouTube en otra pestaña, nunca en la ventana de la app. Con `language`, los subtítulos salen encendidos en ese idioma y el reproductor habla en él. Sin conexión enseña una tarjeta en su lugar, y un id que no es de YouTube no pinta nada.
- **Úsalo cuando** un vídeo explicativo va dentro de una página o de una ventana de ayuda.
- **No lo uses cuando** el vídeo no está en YouTube: aún no hay componente, y se avisa antes de crear uno.
- **API:** props `videoId` (los 11 caracteres de YouTube), `title` (el del póster y el nombre del reproductor), `duration` (como la escribe la página, «2 min»), `icon`, `language` (el código de idioma de la persona, `es` o `pt-BR`; lo que no es un código de idioma no llega al reproductor).
- **Ionic:** ninguno (botón propio y un `iframe` con sandbox), con `HubIcon`.

## Asistente

El host lo configura una vez al arrancar (`configureAssistant`) y suma `assistantMessages` a sus catálogos de textos.

Cada dato de la tarjeta que aprueba una escritura (`AssistantField`) puede traer `choice`, un valor de una lista cerrada («Claro», «50 m»): la línea de una acción normal lo dice siempre con el nombre de su dato delante, también el primero («Apariencia: Claro»), porque suelto no dice qué cambia. Lo mismo el nombre o los apellidos de una persona (`first_name`, `last_name`): «Apellidos: Ruiz», y «Apellidos: —» si se borran. Un cambio que manda vacío un dato de facturación de quien paga (`tax_id`, `billing_…`) también lo enseña así («NIF: —»), porque se borra; otro dato vacío no sale. Puede traer también `colour`, un color `#rrggbb` que su esquema declara: la línea lo dice con su nombre y su código y pinta al lado su muestra, como el formulario que lo pide («Color: #800080 ●»); un texto que solo parece un color («#100234») no lleva muestra. La tarjeta entera (`AssistantCard`) puede traer `settings`, una acción de ajustes (los de una app o los de la propia persona) que no toca ningún registro: ninguno de sus datos es aquello sobre lo que se hace, así que todos van con el nombre de su dato delante, también el primero y también un texto («Pie del recibo: ¡Gracias por su visita!», nunca «¡Gracias por su visita!» suelto). Una lista que el servidor nombra dice sus elementos separados por comas, o por punto y coma si alguno lleva una coma dentro; si alguno acaba como una frase (en punto, «?», «!» o «…»), cada uno va en su línea, sin separador detrás del punto. Quien pinte `fieldText` o `fieldLines` por su cuenta necesita `white-space: pre-line` para que se vean esas líneas.

El `done` de cada ronda que manda el host puede traer `sources`, las direcciones web que consultaron sus propias herramientas (en el Hub y en el SaaS, la búsqueda en la web y los tipos de cambio). Una dirección de la respuesta que no sale de ahí, de un resultado del turno ni de la pregunta lleva, fuera de la burbuja, el aviso de una dirección web no consultada, como el de un identificador no leído; sin `sources`, las direcciones no se comprueban.

### `AssistantPanel`
`import { AssistantPanel } from '@erplora/ui/components'`
- **Para qué sirve:** el chat del asistente, el mismo en el Hub y en el SaaS: a la derecha desde 768 px y a pantalla completa en el teléfono, con la línea de lo que la pantalla tiene abierto bajo su cabecera (`useAssistantPageContext`), lo que las herramientas de la pantalla dejan bajo cada respuesta (`pageReply`) y la tarjeta que aprueba cada escritura. Solo se ve en las pantallas con la barra del shell, donde está su botón: en una pantalla con su propio marco (`meta.chrome: false`, como una entrada o el PIN) no sale ni se acopla, aunque el dispositivo lo recuerde abierto, y la siguiente pantalla con barra lo encuentra como se dejó; la tarjeta de una escritura sale igual sobre cualquier pantalla. El cuadro de escribir no lleva micrófono propio: se dicta con el del teclado del dispositivo, que escribe en él como en cualquier campo. Esc lo cierra esté donde esté el foco, salvo con un menú, una ventana o un aviso de Ionic abiertos encima: entonces Esc cierra solo eso, como la capa de más arriba. Acoplado, una ventana de la página (un `ion-modal`, como un `FormModal`) le deja su ancho y no le roba el foco: con un formulario abierto se sigue escribiendo en el panel y el formulario queda debajo, intacto; la tarjeta y el informe del propio asistente siguen encima de todo. En el teléfono, una ventana sigue tapando el panel.
- **Úsalo cuando** el host lo monta una sola vez junto al panel del shell, mientras hay una sesión.
- **No lo uses cuando** una pantalla quiere su propio chat: el panel es uno por pestaña, que se abre con `AssistantButton` o `useAssistant()`; una pantalla con su propia conversación → `usePageAssistant`.
- **API:** slot `empty` con `{ setup, ask }` para la bienvenida; lo demás sale de `configureAssistant`. Con `browser` (`AssistantBrowser`) el host tiene un segundo modo, en el que sus propias herramientas hacen en el navegador, con la sesión de la persona, lo que pide el modelo: `turnUrl`, la ruta de sus turnos; `context(client)`, lo que se le cuenta al modelo (`instructions`, `index` y `operations`), leído una vez por mensaje; y `tools(client)`, sus herramientas (`AssistantPageTool[]`), que se ofrecen en cada ronda delante de las de la pantalla abierta y ganan a una con el mismo nombre. Cada ronda de ese modo manda `messages`, `instructions`, `index`, `page_tools`, `page_now` y `continuation`, y recibe los mismos avisos que el otro. Una llamada a una herramienta que nadie ofrece la oye el modelo como no hecha. El modo se elige con el botón de la barra (`AssistantButton` con `mode`), queda fijo en cada conversación y el icono del título del panel dice cuál es: el de siempre en el del servidor y un robot en el del navegador. Con `only` en `browser` el host no tiene el modo del servidor: toda conversación, la del panel y la de cada pantalla (`usePageAssistant`), va por el del navegador, no hay nada que elegir, el icono del título es el de siempre (las estrellas: el robot solo distingue al del navegador cuando están los dos) y una conversación del servidor guardada en la pestaña no se reanuda, empieza una nueva. Sin `browser`, el asistente es solo el del servidor. Con `toolFiles` (`AssistantToolFile`: terminación, tipo, tamaño máximo y clave del aviso, con los textos del host) el adjuntar acepta además los ficheros que una herramienta del host recibe tal cual (en el Hub, la copia de un negocio, `.blueprint.zip`), con su propio tope; sin él, solo lo que lee erplora.com. Con `imageNames` el turno del host recibe cada imagen adjunta con su nombre (`filename`, junto a `image_url`), para que sus herramientas puedan guardarla entera (en el Hub, en Archivos): su servidor se la nombra al modelo y la manda a erplora.com sin ese campo; sin él, la imagen va como la toma erplora.com, sin nombre. Cada fila `executed` del turno que manda el host puede traer `reason`, el motivo de un fallo por el idioma en que se dijo (`{ es: '…' }`): el recibo lo añade tras «No se hizo, falló: …» solo leído en ese idioma; sin él, el recibo queda como siempre. Una fila `executed` puede traer también `file` (`HandedFile`: `filename`, `content_type` y `content`), el fichero entero que da una lectura del host (en el Hub, el CSV de una exportación): bajo la respuesta sale el icono de descarga con el nombre del fichero a la vista («Descargar {nombre}» como nombre accesible y título), que lo entrega a `saveFile` del host con el `t` del panel, para sus avisos (en el Hub, las descargas del navegador o las de su app); la historia de la pestaña guarda solo su nombre, y tras recargar dice que ya no está y que se pida otra vez. Sin `saveFile`, el chat no ofrece ningún fichero. Con `lastMessageOnly` la respuesta es solo el último mensaje del modelo, el que ya no pide herramientas: lo que escribe junto a una consulta o a un cambio es su nota de trabajo, se ve mientras la escribe y sale de la burbuja al cerrar esa ronda (la conversación que lee el modelo la conserva); lo usa erplora.com. Sin él, cada ronda escribe su propio párrafo en la misma burbuja, como el resumen que el Hub pone junto a una tarjeta, y una ronda cuyo `done` trae `note` (lo que escribió junto a sus herramientas es una nota de trabajo; lo decide el servidor del host) retira al cerrarse solo su propio párrafo: lo que dijeron las rondas anteriores se queda. Lo usa el Hub, que marca toda ronda que pide herramientas salvo dos en las que el asistente dice algo a propósito antes de la tarjeta: la que pide una acción peligrosa (su resumen, que se revisa antes de confirmar) y la que pide una acción que esa persona solo hace con la aprobación de un responsable (el aviso de que la tarjeta la pedirá). Un `error` del turno con el código `assistant.not_for_business` (el servicio no atiende a este negocio) dice que se contacte con el soporte de ERPlora, sin «Reintentar»; cualquier código que el chat no conoce es una avería pasajera, con «Reintentar». Con los mensajes del mes gastados o un plan sin asistente, quien puede mejorar el plan (`canUpgrade`) ve «Mejorar plan» solo en la web y con la dirección del plan (`planUrl`); en la app instalada, o sin esa dirección, ve solo las cifras y el día en que se renuevan, nunca que se lo pida al propietario. Quien no puede ve la frase del host (`spentNoteKey`) o, sin ella, que se lo pida a quien administra el negocio.
- **Ionic:** `ion-button`.

### `AssistantButton`
`import { AssistantButton } from '@erplora/ui/components'`
- **Para qué sirve:** el botón de la barra superior que abre y cierra el asistente; solo aparece si el host deja usarlo. Un host con los dos modos pone uno para cada uno, los dos del mismo panel: `<AssistantButton mode="server" />` y `<AssistantButton mode="browser" />`.
- **Úsalo cuando** en la pieza de barra del proyecto (`chrome.topbar` de `createShell`).
- **No lo uses cuando** se quiere abrir desde una pantalla → `useAssistant()`.
- **API:** `mode` (`'server'` o `'browser'`), opcional. Con él, el botón lleva siempre el icono de ese modo y su nombre («Asistente», con las estrellas; «Asistente (API)», con el robot), abre el panel en ese modo y se marca solo mientras el panel está abierto con una conversación suya, que es cuando otra pulsación lo cierra. Si la conversación abierta es del otro modo, empieza una nueva; el dispositivo recuerda el modo elegido. El de `browser` no pinta nada si el host no configuró ese modo (`browser` en `configureAssistant`), así que se puede poner siempre. Si ese modo es el único (`only` en `browser`), el de `server` no pinta nada y el de `browser` es simplemente el asistente: las estrellas, «Asistente» como nombre y título y `data-testid="assistant-button"`. Sin `mode`, abre y cierra la conversación que haya, con el icono de su modo.
- **Ionic:** `ion-button`.

### `useAssistantPageTools`
`import { useAssistantPageTools } from '@erplora/ui/components'`
- **Para qué sirve:** las herramientas que la pantalla abierta ofrece al asistente, como las herramientas de cliente de cualquier chat: el modelo las pide y las hace la propia pantalla (proponer una partida en una hoja sin guardar), no el servidor.
- **Úsalo cuando** lo que pide la persona se aplica en la pantalla que tiene abierta y todavía no está guardado.
- **No lo uses cuando** es leer o cambiar lo guardado: es una operación del host, que el asistente ya llama, con su tarjeta si escribe.
- **API:** `useAssistantPageTools(tools)`, en el `setup` de la página, con una lista, una referencia o una función que la da (`AssistantPageTool[]`); lo que la página deja de ofrecer no se pide más. Cada herramienta: `name` (palabras en minúscula unidas por un `_`, `invoice_sheet_propose`; las del host llevan dos), `description` (para el modelo, en inglés), `parameters` (el JSON Schema de sus datos, un objeto) y `run(args, signal, call)`, que la hace: lo que devuelve lo oye el modelo (un texto tal cual, lo demás en JSON, nada como hecho) y, si lanza un error, oye por qué no se pudo (de un `ApiError`, también sus campos); `now()`, opcional, lo que cambia en la página sin que el modelo lo sepa (lo que sigue propuesto, lo que la persona aceptó o deshizo), como datos y no como instrucciones; `signal` se aborta con «Detener»; `call` (`PageCall`) es la llamada que contesta, su `call_id` y el `continuation` de la ronda que la pidió (`null` si no trajo ninguno), para una página cuyo trabajo vuelve a necesitar al modelo en su servidor y lo hace dentro de la misma petición de la persona (en el Hub, el cálculo de un bloque de Informes, que no gasta otro mensaje); trae también `confirm(card)`, que enseña a la persona la tarjeta de una escritura (`AssistantCard`), la misma de siempre, y espera su respuesta (`Decision`: `accepted` y lo que escribió, `typed`; «Cancelar», «Detener» o una tarjeta que no se hace desde el chat llegan como un no, y «Cancelar todo» deja sin hacer también las llamadas de detrás), `read`, las lecturas del host que las herramientas ya hicieron en esa conversación (las que cuenta el `ran` de `pageReply`), `attached`, si la persona adjuntó algún fichero en ella, y `files`, los que adjuntó y la pestaña aún tiene enteros (`name`, `mime` y `data` en base64, sin el prefijo `data:`), en el orden en que los adjuntó: los de antes de recargar la página quedan solo por su nombre y no están. Se ofrecen mientras la página está abierta: no bajo otra que se abre encima ni al cerrarse. Cada ronda del turno lleva en `page_tools` las que haya en ese momento (`name`, `description` y `parameters`); sin ninguna, el turno es el de siempre. La llamada la hace solo la página que la ofreció en esa ronda: si se ha cerrado, no se hace y el modelo lo oye; otra página con una herramienta del mismo nombre no la recibe. De dos abiertas con el mismo nombre, la ofrece la última. El servidor del host tiene que ofrecer al modelo lo que trae `page_tools`, sin ejecutarlo: el resultado llega ya en `messages` y la llamada no vuelve en `pending`. Lo que dicen los `now()` se lee al enviar la persona su mensaje y va en `page_now` (por el nombre de cada herramienta), igual en todas las rondas de ese turno: lo que el propio turno hace en la página se oye solo por sus llamadas. No se guarda en la conversación ni se enseña; el servidor del host se lo cuenta al modelo junto a ese mensaje.
- **Ionic:** los avisos de entrar y salir de la página (`onIonViewWillEnter`, `onIonViewDidLeave`).

### `useAssistantPageContext`
`import { useAssistantPageContext } from '@erplora/ui/components'`
- **Para qué sirve:** lo que la pantalla abierta tiene abierto («Cena de empresa, 12 personas · Lucía Ferrer», «Correo nuevo»), dicho en una línea bajo la cabecera del panel del asistente; y, si la pantalla lo da, cómo empieza la conversación vacía («¿Qué quieres responder?», con una sugerencia que se pide con un toque) y qué dice la caja de escribir («Dime qué respondo», «Pide un ajuste»). La línea va con su icono, el título en negrita y el subtítulo tras un punto; si no cabe, el título termina en «…» antes que el subtítulo, y el texto entero queda en su título. Para un lector de pantalla es una nota llamada «Lo que tienes abierto». Sin nada declarado, no hay línea. Se dice mientras la pantalla está abierta: no bajo otra que se abre encima ni al cerrarse; de dos que declaran, la última a la que llegó la persona. Solo la ve la persona: el turno no lo lleva al servidor, y el modelo sabe lo que hay abierto por las herramientas de la pantalla (`useAssistantPageTools`).
- **Úsalo cuando** la pantalla trabaja sobre un registro concreto con el asistente al lado (una conversación de la bandeja, un correo nuevo) y la persona tiene que ver a qué se refiere lo que pide.
- **No lo uses cuando** es el título de la pantalla → `AppTopbar`; es lo que el asistente puede hacer en ella → `useAssistantPageTools`.
- **API:** `useAssistantPageContext(context)`, en el `setup` de la página, con un objeto, una referencia o una función que lo da (`AssistantPageContext`: `icon`, un nombre de Iconify registrado, `title` y `subtitle` opcional; `prompt`, lo que pregunta el panel mientras su conversación está vacía, en lugar del arranque del host, con `suggestion`, una petición que se envía con un toque; y `placeholder`, las palabras de la caja vacía del asistente en lugar de las suyas), o `null` cuando no tiene nada abierto; la línea, el arranque y la caja siguen sus cambios.
- **Ionic:** los avisos de entrar y salir de la página (`onIonViewWillEnter`, `onIonViewDidLeave`).

### `pageReply`
`import { pageReply } from '@erplora/ui/components'`
- **Para qué sirve:** lo que una herramienta de la pantalla (`useAssistantPageTools`) devuelve cuando el panel enseña más de lo que oye el modelo. Bajo la respuesta de ese turno, tras los recibos de las acciones, un recibo de pantalla: una línea con su icono y la frase del host que se despliega (chevrón, `aria-expanded`) en la lista de sus enlaces, cada uno con su título y su día en el idioma de la persona («Cena de Navidad del equipo 18 dic 2025»); un enlace abre su pantalla al lado del panel acoplado y, en el teléfono, cierra el panel para enseñarla; una ruta que la app no sirve queda como texto. Y en el teléfono, bajo la última respuesta ya terminada, la acción que la herramienta nombra («Ver el borrador»), que cierra el panel para dejar a la vista lo que escribió en la página; al reabrirlo la conversación sigue donde estaba. Al lado del panel acoplado no sale, porque la página ya se ve. Se guarda con la conversación de la pestaña. El panel nunca envía nada por la página ni lleva botón de enviar: lo envía la persona desde la pantalla.
- **Úsalo cuando** una herramienta de la pantalla escribe en ella (el borrador de una respuesta) o dice qué ha consultado para hacerlo (las conversaciones anteriores con un cliente).
- **No lo uses cuando** basta con lo que oye el modelo: `run` devuelve el texto o el objeto tal cual; es una escritura del servidor, que ya tiene su tarjeta y su recibo.
- **API:** `pageReply({ answer, receipt, seeOnPage, ran, changedPage, handed })`, lo que devuelve `run`: `answer`, lo que oye el modelo (un texto tal cual, lo demás en JSON, nada como hecho); `receipt` (`AssistantPageReceipt`: `icon`, `key`, la clave de la frase en el catálogo del host, que se dice con `count`, el número de enlaces, como plural, y `values`; y `links`, cada uno `AssistantReceiptLink`: `title`, `date` en ISO 8601, `path`, la ruta de la app que lo abre, e `icon` opcional); `seeOnPage`, la clave del host del texto de la acción del teléfono; `ran` (`RanOperation`: `operation`, `kind`, `query` si lee o `command` si escribe, `app`, `app_name`, `screen`, `outcome` y `reason`), la operación del host que la herramienta ejecutó por su cuenta: una escritura deja su recibo («Hecho», «Cancelado»…) y cuenta al comprobar lo que dice la respuesta, como las que ejecuta el servidor del host; una lectura no deja recibo ni cuenta como cambio; `changedPage`, si una herramienta propia del host (`browser.tools`) hizo algo en la pantalla abierta (rellenar un campo, abrir un formulario): no deja recibo, pero cuenta como hecho al comprobar lo que dice la respuesta, igual que toda herramienta de una pantalla; `handed` (`HandedFile`: `filename`, `content_type` y `content` en base64), el fichero entero que la herramienta entrega a la persona (en el Hub, el CSV de una exportación que pide el asistente del navegador): bajo la respuesta sale su descarga, igual que el `file` de una fila `executed` del servidor del host, y el modelo no oye su contenido, solo `answer`. Varias llamadas de un turno dejan sus recibos en el orden pedido; una que falla, se detiene o llega a una página ya cerrada no deja nada.
- **Ionic:** `ion-button` (la acción del teléfono); el recibo, un botón propio, con `HubIcon`.

### `usePageAssistant`
`import { usePageAssistant } from '@erplora/ui/components'`
- **Para qué sirve:** el asistente de una pantalla que tiene su propia conversación, aparte de la del panel (en el Hub, el cuaderno de cada informe): lo que se pide allí no sale en el panel ni en otra pantalla. Pregunta como el panel, por la misma ruta y con la misma aprobación (por la del modo del navegador, con el cliente de la página, si el host lo tiene como único modo, `only`; si lo tiene junto al del servidor, por la del servidor), y guarda su conversación en la pestaña con su propia clave: recargar la recupera y cerrar la pestaña la pierde. Es de la persona de la sesión: tras un cambio de usuario, quien entra la encuentra vacía; al cerrar sesión (`forgetAssistant`) se borran las de todas las pantallas, también las guardadas antes de recargar. No abre ni cierra el panel.
- **Úsalo cuando** cada registro que se abre lleva su propia conversación con el asistente y no se mezcla con la del panel ni con la de otro registro.
- **No lo uses cuando** la pantalla solo ofrece herramientas al chat de siempre → `useAssistantPageTools`; o se quiere abrir el panel → `useAssistant()`.
- **API:** `usePageAssistant(scope)`, en el `setup` de la página, con el nombre de esa conversación (`reports.notebook.<id>`); devuelve el mismo `Assistant` que `useAssistant()` (`state`, `ask`, `retry`, `stop`…), el mismo para todas las veces que se monta esa pantalla. Las herramientas que la página ofrece con `useAssistantPageTools` le llegan igual que al panel.
- **Ionic:** ninguno.

### `AssistantWriting`
`import { AssistantWriting } from '@erplora/ui/components'`
- **Para qué sirve:** la espera del asistente: tres puntos que parpadean donde va a salir su respuesta y todavía no tiene palabras.
- **Úsalo cuando** una pantalla pide algo al asistente fuera de su panel y la respuesta tarda, como el cuaderno de Informes mientras decide qué calcular.
- **No lo uses cuando** es la carga de una pantalla: ahí vale su esqueleto. El chat del asistente ya lleva esta espera bajo cada respuesta que se escribe.
- **API:** sin props. Dice «El asistente está escribiendo» a quien no la ve.
- **Ionic:** ninguno.

### `AssistantEmpty`
`import { AssistantEmpty } from '@erplora/ui/components'`
- **Para qué sirve:** la bienvenida del chat vacío: una frase y atajos que se preguntan al pulsarlos.
- **Úsalo cuando** el host rellena el slot `empty` de `AssistantPanel` con sus palabras y sus atajos.
- **No lo uses cuando** es el estado vacío de una pantalla → `EmptyState`.
- **API:** props `text`, `shortcuts`; evento `ask(text)`.
- **Ionic:** ninguno; `HubIcon`.

### `AssistantMarkdown`
`import { AssistantMarkdown } from '@erplora/ui/components'`
- **Para qué sirve:** un texto en Markdown (negrita, cursiva, código, títulos, listas, tablas, citas y separadores) pintado con elementos de Vue, nunca con `v-html`: nada de lo que trae el texto llega a ser HTML. Una tabla cabe en su caja, también en un teléfono: una celda de texto corrido (cuatro palabras o más) parte en varias líneas hasta una palabra larga, con guion donde el navegador conoce el idioma, y una etiqueta (un nombre, un importe, una fecha) deja sus palabras enteras; en un teléfono de menos de 375 px las celdas dejan 4 px a cada lado en vez de 6, para que una tabla de cuatro columnas quepa en la burbuja; solo una tabla de tantas columnas que ni así cabe se desplaza de lado dentro de su caja. Un enlace solo lleva a una pantalla que la app sirve, con el nombre que le da el menú si no trae texto; cualquier otra ruta queda como texto.
- **Úsalo cuando** un texto con formato que enlaza a pantallas de la app se enseña fuera del chat, como en la ayuda.
- **No lo uses cuando** es el chat del asistente → `AssistantPanel`, que ya lo usa en cada respuesta; un texto sin formato → un párrafo.
- **API:** props `text`, `screenExists(path)` y `nameOf(path)`; evento `go(path)`, con el que la página navega.
- **Ionic:** ninguno.

## Chat de soporte

### `SupportChat`
`import { SupportChat } from '@erplora/ui/components'`
- **Para qué sirve:** la conversación de un cliente con el soporte de ERPlora, la misma en el panel de erplora.com y en el Hub, o con un negocio en el chat del negocio, como en Crisp o Intercom: los mensajes de quien lee a la derecha y los del otro lado a la izquierda, con su nombre y su avatar en el primero de cada tanda. Visto por el cliente (por defecto), los suyos no llevan nombre (un lector de pantalla oye «Tú») y los del agente sí; visto por el equipo que contesta (`side="agent"`), los del equipo van a la derecha con el nombre de quien contestó en el primero de cada tanda, porque contestan varias personas, y los del cliente a la izquierda con su nombre. Lleva la hora en cada uno y un separador por día («Hoy», «Ayer» o la fecha). Las imágenes (PNG, JPEG, WebP y GIF) y los vídeos (MP4, WebM y QuickTime) se ven en su sitio; cualquier otro fichero, o el que no se puede enseñar, es un enlace con su nombre y su tamaño. Las direcciones web de un texto son enlaces. El redactor adjunta ficheros de cualquier tipo, los enseña antes de enviar, cada uno con su nombre entero (en más de una línea si no cabe en una) y su tamaño, y los quita de uno en uno; avisa al elegirlos si pasan de 5 o de 20 MB en total, y lo escrito solo se borra cuando el servidor lo ha guardado: si el envío falla, dice el motivo y deja el texto y los ficheros para enviarlos otra vez. Intro envía y Mayús+Intro salta de línea; en una pantalla táctil Intro salta de línea y envía el botón. Tras enviar, con teclado y ratón el cursor vuelve al cuadro para escribir el siguiente; en una pantalla táctil no, porque el teclado se ha cerrado y el cuadro con el cursor guardaría su hueco debajo. Se abre por el último mensaje y sigue a los que llegan, salvo que la persona haya subido a leer; los anteriores entran por arriba sin mover lo que se lee. Pinta su carga, su vacío y su error, con «Reintentar» y el correo de soporte, y con cualquiera de ellos se puede escribir. No es una tarjeta: es el contenido entero de una pantalla.
- **Úsalo cuando** la pantalla «Soporte» del panel o del Hub, o la página del chat de un negocio con sus clientes, que le da sus propios textos; también la pantalla del equipo de un negocio que contesta a sus clientes en el Chat del Hub, con `side="agent"`. Ocupa el alto de lo que lo contiene: `AppPage` con `content-layout="detail-fill"`.
- **No lo uses cuando** la conversación es con el asistente → `AssistantPanel`; es la del negocio con sus clientes por WhatsApp, que tiene sus propias reglas de envío → la bandeja del Hub.
- **API:** solo pinta; los datos y las órdenes son de la página. Props `messages` (`SupportChatMessage[]`, del más antiguo al más nuevo, con los campos que contesta el servidor: `id`, `author` (`customer`, `agent`), `author_name`, `text`, `created_at` y `attachments` con `id`, `name`, `content_type` y `size`), `loading` (los primeros mensajes o los anteriores están en camino), `failed` (la última carga falló; lo que ya se veía sigue), `hasMore` (hay mensajes anteriores), `supportEmail` (el buzón que se ofrece cuando algo falla; vacío, ninguno), los textos que son de soporte, cada uno con el de soporte si no se da: `label` (el nombre de la conversación para un lector de pantalla, «Conversación con soporte»), `emptyHeading` y `emptyMessage` (el título y el texto del vacío, «¿En qué podemos ayudarte?» y «Escríbenos aquí…»; `emptyMessage` vacío no pone texto debajo) y `agentName` (quien contesta cuando un mensaje no trae el nombre de la persona, «Soporte de ERPlora»), `side` (`SupportChatSide`: quién lee, `customer` por defecto o `agent`, el equipo que contesta), `customerName` (quién es el cliente cuando su mensaje no trae su nombre, por ejemplo su correo; sin él, «Cliente»), `attachmentUrl(attachment)` (la dirección de un adjunto en nuestro servidor) y `send(draft)` (`SupportChatDraft`: `text` y `attachments` con `name`, `content_type` y `data` en base64; resuelve cuando el mensaje está guardado y, si rechaza con un `ApiError`, se lee su motivo; si resuelve `false`, la página lo ha retenido y dice ella por qué, bajo un campo suyo: lo escrito sigue en el cuadro y encima no sale nada), `canSend` (`true` por defecto; en `false` la página no deja enviar todavía, como el equipo del chat de un negocio que ya ha mandado 3 mensajes seguidos sin respuesta: Enviar queda desactivado, Intro no envía y `send` no se llama, y lo escrito y los adjuntos esperan en el cuadro, donde se puede seguir escribiendo y adjuntando; el porqué lo dice la página en `fields`), `timeZone` (la zona IANA cuyo reloj dice el día que separa los mensajes y la hora de cada uno: el Hub le da la del negocio; sin ella, la del aparato, como en erplora.com), `writing` (`SupportChatWriting`: `text`, `files` y `sending`; lo escrito y sin enviar cuando la página lo guarda para que dure más que el cuadro, uno por conversación, como el Chat del Hub, cuya ventana se cierra y se vuelve a abrir: el cuadro escribe en él y lo enseña al volver, y un mensaje en camino lo vacía al guardarse o lo deja como estaba si se rechaza, también con el cuadro ya cerrado; sin él, el cuadro guarda lo suyo); slot `fields` (lo que la página pide con el mensaje, encima del cuadro, también con la conversación vacía: el correo del primer mensaje en el chat de un negocio); eventos `retry`, `load-more` y `open-attachment(attachment, event)`, al pulsar una imagen o un fichero: en un navegador no hace falta escucharlo, porque su enlace ya lo abre o lo descarga; la app instalada no hace ninguna de las dos cosas y su página detiene el clic (`event.preventDefault()`) y guarda el fichero, que el servidor da con su tipo solo si `attachmentKind(content_type)` no es `file` (una imagen o un vídeo de los que se ven en su sitio) y, si lo es, como descarga.
- **Ionic:** `ion-textarea`, `ion-button`, `ion-spinner`, con `EmptyState`, `InlineFeedback`, `UserAvatar` y `HubIcon`. La fila en la que se escribe es la misma que la del asistente, `src/components/MessageComposer/`, una pieza interna que no se exporta.
- **Los mensajes que le da la página:** el servidor contesta por páginas (`{ messages, has_more }`) y la página lleva un `SupportChatThread` (`messages` y `hasMore`), que unen `withNewest(thread, page)` (la página más reciente, que sustituye lo que repite y conserva los anteriores ya leídos), `withEarlier(thread, page, first)` (la de antes del mensaje `first`) y `withSent(thread, message)` (el que se acaba de enviar): sin huecos ni repetidos.

### `useThreadScroll`
`import { useThreadScroll } from '@erplora/ui/components'`
- **Para qué sirve:** dónde se mira un hilo de mensajes: se abre por el último y se queda ahí mientras llegan otros, termina de cargar una foto o el teclado encoge la caja, hasta que la persona sube a leer; los anteriores entran por arriba sin mover lo que lee.
- **Úsalo cuando** la pantalla pinta su propio hilo dentro de una caja que se desplaza, del mensaje más antiguo al más nuevo (la Bandeja de WhatsApp, la página pública del chat).
- **No lo uses cuando** el hilo es un `SupportChat`, que ya lo lleva; es una lista de registros → `DataTable`.
- **API:** `useThreadScroll(box, content, ids)`, en el `setup`: `box`, la referencia de la caja que se desplaza; `content`, la de lo que lleva dentro, un solo elemento que crece con los mensajes; `ids()`, los identificadores en el orden en que se ven. Devuelve `stick()`, que lleva al final y lo sigue desde ahí: se llama cuando la persona envía. Si la misma pantalla cambia de conversación, el hilo lleva `:key` con la suya, para que cada una se abra por su final.
- **Ionic:** ninguno.

## Bandejas de conversaciones

Las piezas que comparten las bandejas del Hub en las que un equipo atiende a sus clientes (la de WhatsApp y la de
correo): lo que es igual en todas, con sus textos en `en` y `es`. Solo pintan y piden: los datos, los permisos y las
órdenes son de la página, que también confirma lo que se borra. El redactor es uno para todos los canales
(`InboxComposer`); lo propio de cada canal (el hilo, los campos de su redactor, la ficha del cliente) es de su app. La
lista de conversaciones es un `DataTable`, y sus filtros (estado,
asignada a, sin leer…) son los suyos: un `select` para lo cerrado, un `lookup` para una persona o un cliente (su `load`
puede poner delante «A mí» y «Sin asignar»), `boolean` y `date`; en el teléfono salen en su hoja, con «Aplicar».

### `InboxAssignee`
`import { InboxAssignee } from '@erplora/ui/components'`
- **Para qué sirve:** la línea «Asignada a» de una conversación. Quien puede asignar a cualquiera elige del equipo en un `Combo` que busca mientras se escribe, con la persona que la lleva ya puesta; los demás leen quién la lleva, o «Nadie». **Asignármela** sale salvo que ya sea suya (la página la pide como «solo si está libre», para no quitársela a nadie), y **Quitar asignación**, con alguien asignado, a quien la lleva o puede asignar a cualquiera.
- **Úsalo cuando** el panel de una conversación de una bandeja dice y cambia a quién está asignada.
- **No lo uses cuando** se filtra la lista por la persona asignada → el filtro de `DataTable`; se elige a una persona en un formulario → `Combo`.
- **API:** props `assignee` (`InboxPerson`: `{ id, name }`, o `null`), `me` (el id de quien mira), `canAssign`, `search` (`ComboSearch`: el equipo que puede llevarla, del servidor), `pending` (aparta los botones mientras se guarda), `testid` (prefijo de `-assignee`, el `Combo`; `-assigned`, el nombre; `-assign-me` y `-unassign`); eventos `assign(personId)`, `assignToMe` y `unassign` (también al vaciar el `Combo`).
- **Ionic:** `ion-button`, con `Combo`.

### `InboxStatusChoice`
`import { InboxStatusChoice } from '@erplora/ui/components'`
- **Para qué sirve:** la línea «Estado» de una conversación, con los botones **Abierta**, **Pendiente** (esperando al otro lado) y **Cerrada**, el de su estado marcado. Elegir otro lo pide; el que ya tiene, nada.
- **Úsalo cuando** el panel de una conversación de una bandeja cambia su estado.
- **No lo uses cuando** solo se enseña el estado → `StatusPill`; se filtra la lista por estado → el filtro `select` de `DataTable`.
- **API:** props `status` (`InboxStatus`: `open`, `pending`, `closed`) y `testid` (prefijo de `-choice`, los botones, y `-open`, `-pending` y `-closed`); evento `change(status)`.
- **Ionic:** `ion-segment` (en `md`), `ion-segment-button`.

### `InboxNote`
`import { InboxNote } from '@erplora/ui/components'`
- **Para qué sirve:** una nota interna en el hilo de una conversación, que el otro lado nunca ve: «Nota interna» en una tarjeta amarilla con borde discontinuo, centrada entre los mensajes, con su texto tal como se escribió, su autor y su hora; a quien puede borrarla, la papelera, solo el icono, con «Borrar nota» como nombre accesible y título. Sus textos llegan a AA sobre el amarillo en claro y en oscuro y con cada paleta (lo mide `InboxNote.contrast.test.ts`). No es uno de los tipos de tarjeta: es una entrada del hilo, como un mensaje.
- **Úsalo cuando** el hilo de una bandeja pinta sus notas entre los mensajes.
- **No lo uses cuando** es un aviso de la pantalla → `InlineFeedback`; un mensaje del chat → `SupportChat`.
- **API:** props `text`, `author` (su nombre), `at` (ISO 8601, para el `<time>`), `time` (esa hora como la escribe la página, en el reloj del negocio), `canDelete`, `testid` (el de la nota; su papelera, `<testid>-delete`); evento `delete` (la página pregunta antes de borrar).
- **Ionic:** `ion-button`, con `HubIcon`.

### `InboxNoteForm`
`import { InboxNoteForm } from '@erplora/ui/components'`
- **Para qué sirve:** la pestaña **Nota interna** del cuadro para escribir de una conversación: el campo para una nota que solo ve el equipo y **Añadir nota**, apagado sin texto o mientras se guarda la anterior; Ctrl+Intro (⌘+Intro) también la añade, e Intro solo salta de línea. El motivo de un rechazo sale debajo del campo.
- **Úsalo cuando** una bandeja escribe notas internas fuera de su redactor; `InboxComposer` ya lo lleva en su modo de nota interna, con «Cancelar».
- **No lo uses cuando** se escribe al cliente → `InboxComposer`; es un formulario → `FormModal`.
- **API:** `v-model` (el texto; la página lo vacía cuando la nota queda guardada y al cambiar de conversación), `pending`, `error` (el motivo del rechazo), `maxlength` (5000), `cancelable` (**Cancelar** antes de **Añadir nota**, para un redactor que se pliega), `testid` (prefijo de `-note`, el campo; `-note-error`, `-cancel-note` y `-add-note`); eventos `submit(text)`, con el texto sin los blancos de los lados, y `cancel`.
- **Ionic:** `ion-textarea` (con contorno, en `md`), `ion-button`, con `InlineFeedback`.

### `InboxComposer`
`import { InboxComposer } from '@erplora/ui/components'`
- **Para qué sirve:** el redactor al pie del hilo de una conversación, el mismo en el correo, en WhatsApp y en el Chat, como en Front, Zendesk o Missive. Plegado es una línea que invita a escribir («Escribe una respuesta…») y abre el primer modo, con los demás modos a su lado como botones de solo icono (Responder a todos, Reenviar, Nota interna). Abierto es una tarjeta: arriba el aviso del canal (de quién es el borrador, quién está escribiendo); con dos modos (Responder y Nota interna, como en WhatsApp y el Chat), un `ion-segment` de un toque, y con tres o más (el correo), un desplegable con el icono y el nombre del modo, cuyo menú lista cada modo con su icono y su texto; los campos del canal (De, Para, Cc y Asunto en el correo; nada en el Chat); el texto, que crece con lo que se escribe; la marca «Borrador del asistente» con «Deshacer», y lo que el asistente acaba de cambiar, resaltado sobre el texto unos segundos; el texto citado plegado tras «…», que lo enseña y lo esconde; los ficheros elegidos; el motivo de un envío fallido («No se pudo enviar. Lo escrito sigue aquí.») con «Reintentar»; y la barra: Adjuntar y el asistente si el canal los tiene, los botones propios del canal, Descartar, el estado del borrador («Guardando…», «Borrador guardado · 12:41» o «No se pudo guardar el borrador»), «Enviar más tarde» y Enviar. Los botones de icono no llevan texto, con su etiqueta como nombre accesible y como título. En una tarjeta de menos de 440 px el estado del borrador baja a su propia línea, encima de los botones, para que todos quepan. Al abrirse con un toque, el cursor va al texto (o a la nota). Ctrl+Intro (⌘+Intro) envía e Intro salta de línea. Mientras el mensaje va en camino, el texto queda a la vista y bloqueado, el modo no cambia y Enviar lleva su rueda y se llama «Enviando»; «Reintentar» y «Enviar más tarde» se apagan mientras no se puede enviar; bloqueado (`disabled`: otra persona tiene el borrador, o el canal no puede enviar ahora, como WhatsApp pasadas sus 24 horas) la respuesta se lee pero no se escribe ni se envía, y tampoco se adjunta, se pide al asistente ni se descarta; el modo sí cambia, para dejar una nota interna, y el aviso de arriba sigue funcionando («Tomar el borrador»). En un modo de nota interna enseña, en lugar de la respuesta, un `InboxNoteForm` con «Cancelar», que pliega el redactor. No es uno de los tipos de tarjeta: es el pie del hilo.
- **Úsalo cuando** una conversación de una bandeja se contesta desde su página, también la página de un correo nuevo (con un solo modo).
- **No lo uses cuando** es el chat del asistente o el de soporte → `AssistantPanel` / `SupportChat`, con su propia fila de escribir; es un formulario → `FormModal`.
- **API:** solo pinta y pide; el texto, el borrador y las órdenes son de la página. `v-model` (el texto), `v-model:open` (abierto o plegado), `v-model:mode` (el modo elegido en el menú llega cuando el menú ya se ha cerrado, para que la página pueda cambiar de redactor sin dejar el menú en pantalla) y `modes` (`InboxComposerMode[]`: `value`, `label`, `icon` y `note`, el modo de nota interna; el primero es el que abre la línea plegada), `invite` y `placeholder` (las palabras de la línea plegada y del texto, «Escribe una respuesta…» y «Escribe tu respuesta» si no se dan), `rows` (3), `maxlength`, `attachable` y `accept`, `assistant`, `draftState` (`InboxDraftState`: `saving`, `saved`, `failed`) y `savedTime` (la hora del guardado como la escribe la página), `canSend` (sin él, se envía con palabras escritas; el correo lo da con sus destinatarios o sus ficheros), `sending`, `disabled`, `error` (el motivo de un envío fallido), `assistantDraft`, `changed` (`{ start, end }`, el trozo del texto que el asistente acaba de cambiar: se resalta sobre el texto, oculto a un lector de pantalla, y se desvanece; la página lo quita cuando la persona escribe), `v-model:note` (el texto de la nota interna; la página lo vacía cuando queda guardada), `notePending`, `noteError` y `testid` (prefijo de `-invite`, `-shortcut-<modo>`, `-mode`, `-mode-<modo>`, `-text`, `-changed`, `-assistant-draft`, `-undo-assistant`, `-quote-toggle`, `-error`, `-retry`, `-attach`, `-attach-input`, `-assistant`, `-discard`, `-status`, `-send`, `-note`, `-note-error`, `-cancel-note` y `-add-note`); eventos `send` (solo cuando se puede enviar), `discard` (la página pregunta antes de descartar), `assist`, `files(files)`, `undo-assistant` y `add-note(text)`; slots `banner` (encima de todo, plegado o abierto: un `InboxDraftLine` o un aviso del canal), `fields`, `files`, `quote`, `tools` (los botones del canal, antes de Descartar) y `later` (junto a Enviar, con `{ sendable }`: `<template #later="{ sendable }"><SendLaterButton :disabled="!sendable" … /></template>`, para que el reloj se apague con el texto vacío, mientras envía o con el borrador de otra persona).
- **Ionic:** `ion-textarea`, `ion-button`, `ion-spinner`, `ion-segment`, `ion-popover`, `ion-list`, `ion-item`, con `InlineFeedback`, `InboxNoteForm` y `HubIcon`.

### `SendLaterButton`
`import { SendLaterButton } from '@erplora/ui/components'`
- **Para qué sirve:** «Enviar más tarde» junto a Enviar, como en Gmail, Outlook, Front o Help Scout: el reloj solo, con «Enviar más tarde» como nombre accesible y como título, que abre un menú con «Mañana a las 8:00», «Mañana a las 13:00» y «Elegir fecha y hora», cada opción con su icono y su texto (la hora, como la escribe el idioma de la persona). Mañana y sus horas son las del reloj del negocio, esté donde esté el aparato. «Elegir fecha y hora» abre, cuando el menú ya se ha ido, un diálogo pequeño con un `DateTimeField` que empieza en mañana a las 9:00 y no deja elegir antes de ahora ni después del instante más tardío que dé la página, con «Programar» apagado y la razón al lado mientras falte algo («Elige una hora a partir de ahora.»). Cerrarlo con otro día u otra hora elegidos pregunta antes «¿Descartar los cambios?», como toda ventana que envía lo que la persona rellena; tal como se abrió, se cierra sin preguntar. Una hora rápida que pasa de ese instante sale apagada. Con `pickOnly` el reloj abre el diálogo directamente, sin menú, para un canal cuya ventana deja fuera las horas de mañana (WhatsApp, con sus 24 horas).
- **Úsalo cuando** un redactor de una bandeja deja programar el envío: en el slot `later` de `InboxComposer`, apagado con `:disabled="!sendable"`.
- **No lo uses cuando** se elige una fecha en un formulario → `DateTimeField`; el canal no programa (el Chat).
- **API:** props `timeZone` (la zona IANA del negocio), `max` (el instante más tardío, ISO 8601, como el final de las 24 horas de WhatsApp), `notice` (una línea bajo el día del diálogo que dice por qué hay un máximo), `disabled`, `pickOnly` (sin menú: el reloj abre el diálogo; el botón anuncia un diálogo en vez de un menú), `now` (ahora; el reloj del aparato al abrir el menú, salvo que un test lo fije) y `testid` (el del botón; las opciones llevan `-morning`, `-noon` y `-pick`, y el diálogo `-dialog`, con `-dialog-at` en el día y la hora); evento `schedule(at)`, con el instante elegido en ISO 8601 (UTC).
- **Ionic:** `ion-button`, `ion-popover`, `ion-list`, `ion-item`, con `HubIcon`, `FormModal` y `DateTimeField`.

### `SendLaterDialog`
`import { SendLaterDialog } from '@erplora/ui/components'`
- **Para qué sirve:** el diálogo «Enviar más tarde» de `SendLaterButton` por sí solo, para cambiar la hora de lo que ya está programado desde un botón o una acción de fila que la página abre ella misma («Cambiar la hora» en el hilo o en la lista de programados): `DateTimeField` desde mañana a las 9:00, nada antes de `now` ni después de `max`, «Programar» apagado con la razón mientras falte algo, y «¿Descartar los cambios?» al cerrarlo con otro día u otra hora elegidos.
- **Úsalo cuando** una pantalla reprograma algo ya programado y no hay un reloj junto a Enviar.
- **No lo uses cuando** se programa desde el redactor → `SendLaterButton`, que lo abre solo; se elige una fecha en un formulario → `DateTimeField`.
- **API:** `v-model:open`, props `timeZone` (la zona IANA del negocio), `now` (ahora: nada antes se elige; la página lo toma al abrirlo), `max`, `notice` y `testid` (el del diálogo; `-at` en el día y la hora); evento `schedule(at)`, con el instante elegido en ISO 8601 (UTC), tras el que se cierra.
- **Ionic:** ninguno propio: `FormModal` y `DateTimeField`.

### `InboxDraftLine`
`import { InboxDraftLine } from '@erplora/ui/components'`
- **Para qué sirve:** la línea que dice, con el avatar de la persona, de quién es el borrador de una conversación y cuándo se guardó («Borrador de Marta · guardado ayer 19:32», sobre fondo de aviso) o que alguien está escribiendo una respuesta ahora («Marta está escribiendo una respuesta», con tres puntos que parpadean salvo con la preferencia de menos movimiento), como en Front o Help Scout; el lector de pantalla la oye al aparecer. Cuando la página lo permite lleva **Tomar el borrador**, que se apaga con su rueda mientras se pide.
- **Úsalo cuando** una conversación tiene el borrador de otra persona: en el slot `banner` de `InboxComposer`.
- **No lo uses cuando** el aviso no es de un borrador → `InlineFeedback`.
- **API:** props `author` (su nombre), `time` (cuándo se guardó, como lo escribe la página en el reloj del negocio), `typing`, `canTake`, `pending` y `testid` (el de la línea; su botón, `<testid>-take`); evento `take`.
- **Ionic:** `ion-button`, `ion-spinner`, con `UserAvatar`.

## Clases de la comanda

La comanda es uno de los tipos de tarjeta, con un componente en cada app que la enseña (la pantalla de cocina, las
comandas del TPV): comparten el aspecto, no el contrato. El aspecto vive aquí, como clases que el shell carga con el tema
(`src/shell/theme/order-ticket.css` y `order-board.css`, desde `createShell`); la app no importa nada ni lleva `<style>`
propio, solo pone las clases sobre las piezas de Ionic.

- **`ep-order-ticket`:** la tarjeta. El `article` lleva `data-sem` (`ok`, `warning`, `critical`) y pinta la franja de
  arriba según la espera; su `ion-card` va con `ep-surface`, opaca y nunca de cristal. Dentro: la cabecera (`__head`,
  `__headline`, `__icon`, `__title`, `__label`, `__waiter`, `__clock`, `__timer`, `__wait`, `__number`, `__flags`,
  `__pill` sobre `StatusPill`), el cuerpo (`__body`, `__notes`), el menú (`__menu` y sus partes), cada plato (`__dish`
  con `data-status`, `__dish--menu`, `__qty` (su texto, con `orderTicketQuantity`), `__dish-body`, `__name`, `__allergy`, `__modifiers`, `__dish-note`,
  `__void`, `__meta`, `__state`) y el pie (`__foot`, `__step`, `__more`). En la cabecera, `__label` pone el destino en
  grande en su propia línea y `__waiter` va debajo, aparte; ambos ajustan primero por palabras enteras. En una tarjeta estrecha (un teléfono, o la interfaz al 120 %) `__label` encoge con su columna, de 1,45 a 0,9 rem, para que una palabra larga quepa entera, y por debajo de 17 rem de tarjeta el icono encoge también; si puede llevar el número de un documento («APT-20261231-0003»), su texto va en `TextWithCodes` y el número encoge un poco más, hasta caber entero en su línea; en la tableta y el escritorio conserva su tamaño. En la cabecera
  del menú, `__menu-label` pone el nombre (`__menu-name`) a un lado y cuántos platos lleva (`__menu-count`) al otro, o
  debajo si no caben juntos. En el plato, `__allergy` es el aviso en línea de la alergia del cliente, en rojo y antes de
  los suplementos: su icono (`__allergy-icon`), la alergia en un `strong` y, si el plato lleva alguno de esos alérgenos,
  `__allergy-contains` debajo; la marca «Alergia» de la cabecera es un `__pill` más. `ep-order-ticket-steps` es el
  `ion-popover` de los demás pasos, y `ep-station-dot` el color de una estación delante de su nombre.
- **`ep-order-board`:** la rejilla de comandas, y alrededor la barra fija con las vistas y las estaciones
  (`ep-order-board-bar`), la tabla de lo que queda por hacer (`ep-order-board-totals`, cada cifra en `__num`, a la
  derecha y en una sola línea con su unidad: «0,35 kg» no se parte; en un teléfono la letra y el relleno encogen y un
  plato o una estación largos ocupan más líneas, para que las cifras no se salgan) y las comandas grises mientras carga
  (`ep-order-board-skeleton`). La barra se pega al borde de arriba de la caja que se desplaza, por encima de su
  relleno, para que ninguna comanda asome sobre ella: lee el relleno de arriba del `ion-content` (`--padding-top`), y
  otra caja que se desplace (el tablero solo en pantalla completa) declara el suyo en esa misma variable.
- **Úsalo cuando** una app enseña comandas; la cabecera de cada hoja lista sus clases.
- **No lo uses cuando** la tarjeta es de otro tipo: la fila de una lista es la del `DataTable`, y la mesa es `FloorCard`.

## Fuera del catálogo

`@erplora/ui/shell` exporta también el arranque del shell (`createShell`, rutas, sesión, tema, superficie, avisos e
impresora del dispositivo, `useMyApps`), que no pinta pantallas; los datos van por `@erplora/ui/sdk` (`useLive`,
`useCommand`). Los tipos y las constantes de cada componente se importan del mismo sitio que el componente.

Una pieza que vive dentro de una página (un panel del Inicio) y tiene que empezar de nuevo cuando su página vuelve a la
vista usa `onPageReturn(volver)` de `@erplora/ui/sdk`: Ionic deja montada la página que se deja atrás y solo avisa al
componente de la página, y `onPageReturn` avisa también a lo que hay dentro de ella, cada vez que vuelve tras salir y
nunca al entrar la primera vez.

La página de una dirección que no existe la pone el shell: «Ir a Inicio» y, si el proyecto da un enlace de soporte
(`createShell({ supportHref })`, un `mailto:`), «Contactar Soporte» a su lado. Ningún proyecto pinta la suya.

Dos marcas de una ruta de una app (en su `routes.ts`) hacen que no sea una pantalla: el router no la conoce y el shell
monta su componente (cargado cuando hace falta si es un `() => import(…)`).
`meta.background` es una pieza que corre en todas las pantallas sin pintar nada suyo, junto al panel (el anfitrión de
impresión), montada una sola vez mientras hay una persona dentro. `meta.topbar` es una pieza de la barra superior de la
app (el botón del Chat): `AppTopbar` la pinta tras la pieza del proyecto (`chrome.topbar`) y antes de la campana, en el
orden de las rutas, detrás de la misma puerta que ella (sesión, ruta con `meta.auth` y sin marco propio); en una
pantalla estrecha va al «⋮» con las demás y allí se pinta como fila con su texto (`useTopbarMenu`, `closeThen`;
`TopbarButton` ya lo hace). Cada pieza cuenta como un botón al decidir si la barra se pliega, aunque su propio `v-if` la
esconda. El shell solo la monta: no le pone contador ni la filtra por permisos; la pieza decide si se ve (un `v-if` con
el permiso). Una app puede no tener ninguna.

Una pieza `meta.topbar` no vive una sola vez: se monta en cada barra, y Ionic deja montadas las pantallas de debajo, cada
una con su `AppTopbar`; en una pantalla estrecha solo existe mientras el «⋮» está abierto y se desmonta al cerrarse,
tras `closeThen`. Por eso la pieza solo pide abrir algo: una ventana, su estado o una suscripción (un contador) van en
una pieza `meta.background` o en un módulo compartido, como hace en el Hub el botón de la ayuda (`HelpButton`) con
`HelpEntry`.

La barra de toda tabla con consulta de lista (la de su `table`) usa dos piezas de la carcasa: `chrome.exportList(request)`, que escribe la lista entera en
un fichero y lo guarda (sin ella no hay «Descargar»), y `chrome.tableTools()`, las piezas del proyecto que tocan ahora (se lee
dentro de un `computed`, así que puede seguir a la sesión y devolver solo lo que la persona puede usar). Ver `DataTable`.

El menú lateral del Hub (`createShell({ sidebar })`) nace recogido a sus iconos desde 992 px de ancho, y el botón de la
barra lo abre y lo recoge; el dispositivo recuerda cómo se dejó, para quien lo use y en todas las pantallas
(`readDeviceSetting`). Por debajo de ese ancho es el cajón, siempre con sus textos. Lleva al pie el código QR «Ábrelo en
el móvil» y, debajo, la pieza del proyecto (`chrome.sidebarFooter`). Las entradas van antes que el pie: si el menú mide menos de 832 px de alto (en
píxeles de la página, con el tamaño de la interfaz que elige la persona), el código se pliega a una fila que lo enseña en
un `ion-popover` al tocarla. Lo que la pieza del proyecto añada al pie cuenta en ese alto.

## Lo que aún no existe

Las tarjetas de entidad, la baldosa táctil genérica y el panel de ajustes están en diseño. La fila abierta ya existe: es la fila hija del propio `DataTable`, con los campos que no caben, y no se monta a mano; la tarjeta de cifra es `StatCard`. De la baldosa
táctil (una superficie, un único toque) ya existe la de la mesa en el teléfono, `FloorCard`; la mesa que se arrastra en
el plano, `FloorTile`, no es un tipo de tarjeta. Mientras no existan, no se maqueta una tarjeta
nueva a mano sin avisarlo en la issue o en la PR, para que entre en el diseño de la pieza común.

## Reglas

- Los componentes compartidos se construyen sobre componentes de Ionic, personalizados con sus variables CSS y
  `::part`, y con los tokens `--ep-*` del tema; nada de colores ni medidas sueltas.
- `.ep-glass` (tokens `--ep-glass-*`): material de cristal solo para superficies flotantes; se apaga con la preferencia
  «Efectos de transparencia». Es la clase de `src/shell/theme/glass.css`; en un overlay de Ionic, sus tokens van en
  `::part(content)` o en `--background`, y un componente no declara cristal propio.
- Los huecos de un texto con lo que le sigue los da el tema (`src/shell/theme/global.css`), y la página no les pone
  margen: un párrafo justo encima de un campo con contorno, o del bloque que el campo abre (un formulario, la envoltura
  de otro componente), deja 14 px, lo que la mayoría de los formularios deja entre dos campos; en una ventana `FormModal`, todo campo con contorno que va directamente en su slot, o el bloque que abre (una fecha, un buscador), deja esos 14 px con lo que tenga encima, sea un campo, un párrafo o un aviso (si lo de arriba ya deja más, queda lo suyo); fuera de ese slot, los campos de un formulario, uno bajo otro, van en un bloque con la clase `ep-form-fields`, que deja entre ellos esos 14 px sin una regla propia de la página; el texto de una fila
  deja el hueco de Ionic (8 px) con lo que acaba la fila (`slot="end"`: un valor, un interruptor, un botón), sea un `ion-label`, una casilla u otro bloque, y el `ion-label` deja además sus 10 px arriba y abajo
  dentro de la raya de la fila, así que un texto de tres líneas o más no la toca y una fila de una línea no cambia de
  alto. Una rejilla con `gap` ya separa sus textos: su párrafo lleva `margin: 0`, que gana.
- Las listas de un texto corrido (los pasos de una guía, los puntos de un aviso largo) llevan su número o su viñeta y
  la sangría de una lista: el reset del tema se los quita a todas las listas, y la clase `ep-prose` en el contenedor
  del texto se los devuelve, sin un `list-style` propio en la página (`src/shell/theme/prose.css`, que carga
  `createShell`). Una lista que no es texto (un menú, unas filas, unas etiquetas) no la lleva.
- El tamaño de la interfaz de Mi perfil (60–120 %) es un `zoom` en `<html>` (`setThemeScale`), que recuerda el dispositivo
  para quien lo use (`readDeviceSetting`), no la cuenta. Lo que el navegador mide
  (`getBoundingClientRect`, el tamaño de la ventana) sale en píxeles de pantalla, y un `top`, `left` o `max-height` se
  escribe en los de la página: una pieza que coloca algo junto a otra cosa divide lo medido por `cssZoomOf(el)`
  (`src/shell/css-zoom.ts`, interna), como la lista del `Combo` y la tarjeta de la campana. Los `ion-popover` los
  coloca Ionic con el parche de `@ionic/core` de `patches/` (el arreglo que trae Ionic 9.0.5), que el Hub aplica desde
  `packages/ui/patches/`; se quita al pasar a Ionic 9.
  El mismo parche hace que Ionic, al cerrar una ventana, no cuente como abierta otra que ya se está cerrando: dos
  ventanas que se cierran a la vez devuelven la pantalla de debajo al lector de pantalla. Es un fallo abierto de Ionic
  (ionic-framework#29396), también en Ionic 9; lo comprueba `src/ionic-core-overlays.test.ts`, y al subir de versión el
  arreglo se conserva mientras esa prueba caiga sin él.
  Y hace que un componente `scoped` de Ionic (`ion-buttons`, `ion-header`, `ion-footer`, `ion-label`) suelte lo que Vue
  le quita: al quitar un hijo que había colocado, Ionic deja en el componente el texto vacío que marcaba de dónde venía,
  y ese texto sigue apuntando al hijo. Cada botón que salía de una barra que sigue montada (una pantalla que Ionic guarda
  debajo de la siguiente, un botón tras un `v-if`) se quedaba en memoria con su icono, sus oyentes y su componente, y el
  Hub instalado en un iPhone crecía cientos de megas en un turno. Es un fallo de Stencil, también en su versión de hoy;
  lo comprueba `src/ionic-core-slot-markers.test.ts`, y al subir de versión el arreglo se conserva mientras esa prueba
  caiga sin él.
  Y hace que un `ion-segment` cambie de pestaña con el clic, no al levantar el dedo: Ionic lo trae con el gesto de
  arrastrar la pestaña encendido, y con él un toque cambia la pestaña antes de que el navegador haga el clic de ese
  toque. Si la pestaña nueva cambia lo que hay alrededor (más horas que hacen crecer una ventana y la recolocan, una
  barra de otro alto), el clic cae en lo que la pestaña nueva ha puesto bajo el dedo: un toque en la pestaña de la tarde
  de «Nueva cita» elegía una hora. El gesto queda apagado salvo en un `ion-segment` que lo pida con
  `:swipe-gesture="true"`, y la página no pone nada; lo comprueba `src/ionic-core-segment.test.ts`, y al subir de versión
  el arreglo se conserva.
  Y hace que una ventana (`ion-modal`) no lleve nada escrito en su `style`: su orden, sus zonas seguras y el dejar pasar
  los toques mientras se cierra los dice su propia hoja de estilos, y solo una ventana abierta sobre otra lleva su
  `z-index`. Safari guarda los estilos que calcula y, dentro de un elemento con variables de CSS y un `style` escrito
  por un script, no vuelve a encontrar los que guardó ni los suelta: cada ventana que se abría dejaba unos 2 MB en el
  Hub instalado en un iPhone hasta que el sistema lo cerraba. Lo comprueba `src/ionic-core-modal-style.test.ts`, y al
  subir de versión el arreglo se conserva mientras esa prueba caiga sin él. Por lo mismo, un componente
  de Ionic que se pinta una y otra vez (una ventana, los botones de una fila) no lleva su color ni sus variables en
  `:style`: van en una clase o en un atributo, como `data-action-tone` en las acciones del `DataTable`.
  El router de Ionic (`@ionic/vue-router`) lleva también su parche de `patches/` (el arreglo que ya trae Ionic 9): una
  navegación que el router rechaza, como tocar en el menú la pantalla que ya está a la vista, no deja su dirección
  preparada para la siguiente, que así abre su página; lo comprueba `src/shell/router.test.ts` y también se quita al
  pasar a Ionic 9.
- Ningún alto ni tope de alto se mide por la pantalla (`vh`, `dvh`, `svh`…): en el Chrome de una tableta o un móvil
  `vh` cuenta también la franja de la barra de direcciones y crece con el tamaño de la interfaz, y una ventana medida
  así sale más alta que la página, con su «×» o sus botones cortados. Una ventana o una hoja se mide por la caja de su
  `ion-modal` (`--max-height: calc(100% - 32px)` o un porcentaje), con `::part(content)` y su página en columna y
  `min-height: 0`, para que el contenido encoja y se desplace dentro; lo demás, por lo que lo contiene o, dentro de una
  pantalla, por su contenido (`cqh` del `ion-content` de `AppPage`). Lo comprueba `src/screen-heights.test.ts`.
- Ningún ancho ni tope de ancho se mide por la pantalla (`vw`, `dvw`, `svw`…): el tamaño de la interfaz es un `zoom` en `<html>` que esas
  unidades no descuentan, y al 120 % una caja de `100vw` es un quinto más ancha que el teléfono y se corta por un lado.
  Se da en porcentaje de lo que la contiene (`width: min(420px, 100%)`; también el `--width` de un `ion-popover`). La
  ventana de un `ion-modal` y el valor de una fila `ion-item` pueden llevar `vw`, porque Ionic los reparte dentro de la
  página y de la fila. Lo comprueba `src/screen-widths.test.ts`.
- Una ventana que se abre encima de otra (un `ion-modal` normal, no una hoja con puntos de parada) oscurece lo de
  detrás como cuando se abre sola y se separa de la de debajo con la sombra de ventana (`--ep-shadow-modal`). Ionic les
  quita el velo y la sombra (su `core.css`, pensado para ventanas del mismo tamaño que se tapan del todo) y `createShell`
  se los devuelve con una sola regla (`src/shell/theme/stacked-modals.css`): la ventana no pone nada. La que elige su
  propio velo lo dice con `--ion-backdrop-opacity` en su `ion-modal` (el centro de avisos, 0,12; `FormModal` en oscuro,
  0,6), y su propia sombra con `--ep-shadow-modal`: así le vale sola y encima de otra, mientras que `--backdrop-opacity`
  puesto directamente solo vale sola. Lo comprueba `src/shell/theme/stacked-modals.test.ts`.
- El título de una hoja propia (un `ion-modal` que no es `FormModal`) que lleva un nombre, como el de una tarea, va en
  un elemento dentro del `ion-title`, `<ion-title><span>{{ name }}</span></ion-title>`: así el tema lo deja
  pasar a las líneas que necesite. Escrito directamente en el `ion-title`, Ionic lo corta en una línea con «…», y
  muchas veces ese nombre no sale en ningún otro sitio de la hoja. En el Hub lo comprueba
  `base/frontend/sheet-titles.test.ts`.
- El rótulo de un interruptor (`ion-toggle`), de una casilla (`ion-checkbox`) o de una opción de radio (`ion-radio`)
  pasa a la línea siguiente entre palabras cuando no cabe, también el de una opción de un desplegable: Ionic lo deja en
  una línea con «…», y el tema (`src/shell/theme/polish.css`) lo dice una vez para todos, sin un estilo propio de la
  página. Uno que cabe sigue en su línea.
- La lista de un desplegable (`ion-select` en popover) y el menú que abre un botón (el «⋮» de una fila o de la barra,
  el de una app) nunca salen en una franja de una o dos filas. Ionic los abre bajo su campo o su botón y, si no caben
  enteros, encima solo si allí caben enteros; si no, los encogía a lo que quedaba debajo: una lista larga en el último
  campo de una ventana (decenas de productos) salía al pie de la pantalla, sobre sus botones, y las ocho acciones de una
  cita en una fila baja del teléfono, en una caja con «Editar» solo. `createShell` les da el alto del lado con más
  sitio, como un `<select>` del navegador, y lo que no cabe se desplaza dentro (`src/shell/boot/popover-room.ts`); un
  menú deja con el borde de la pantalla el margen y la flecha que guarda Ionic y, en un ordenador, también la línea que
  Ionic dibuja alrededor de la lista: sin ella, un menú tan alto como el sitio de encima no cabía allí por esos píxeles
  y volvía a la franja de abajo. Se quedan como los abre Ionic los que se
  abren hacia otro lado (el QR de instalar, encima de su enlace) y los que fijan su propio alto (la lista del `Combo`).
  La lista que se abre encima de su campo deja 8 px con él, como la del `Combo`, para que se lea su etiqueta
  (`src/shell/theme/polish.css`). La página no pone nada.
- Un desplegable (`ion-select`) dice su opción elegida con el texto que tiene ahora esa opción. Ionic pinta ese texto
  al pintarse el desplegable y solo lo vuelve a leer cuando se añaden o se quitan opciones: al cambiar el idioma sin
  recargar, una opción traducida cambia su texto en el sitio y el desplegable seguía diciendo el de antes («Last
  touched» con la pantalla en español). Igual con su nombre (`aria-label`): Ionic lo quita del desplegable al cargarlo
  y nombra con él el botón de dentro, el que oye un lector de pantalla, sin volver a leerlo; traducido, se seguía
  oyendo en el idioma de antes («Orden, Last touched»). `createShell` hace que el desplegable vuelva a leer sus
  opciones cada vez que cambia el texto de una de ellas, y que tome su nombre nuevo cuando cambia
  (`src/shell/boot/select-option-text.ts`), en cualquier pantalla y también en las que siguen abiertas detrás. La
  página no pone nada: un `:aria-label` traducido en un `ion-select` basta.
- Una pestaña de un `ion-segment` con nombre (`ion-label`) nunca corta su nombre con «…»: Ionic da a todas el mismo
  ancho, y en un teléfono estrecho la de la palabra más larga se cortaba («Restablec…» junto a «Importar» y
  «Exportar» a 320 px). El tema (`src/shell/theme/polish.css`) hace que ninguna sea más estrecha que su nombre: la
  más larga toma lo que necesita y las demás le ceden el sitio; si ni así caben, la tira se desliza de lado. Las que
  caben no se mueven, y una tira solo de iconos (el tema del menú de usuario) conserva sus partes iguales.
- El texto secundario y el de un aviso se leen (contraste AA) sin que la página ponga nada. Los grises con que Ionic
  escribe en iOS (un `ion-note`, la segunda línea de un `ion-label`, los días de la semana de un calendario) son los de
  `--ep-text-muted`, y un `ion-chip`, `ion-text`, `ion-note` o `ion-label` con `color="warning"` escribe con
  `--ep-warning-text`. El amarillo de los avisos (`--ion-color-warning` y sus tonos) es para fondos y bordes: un texto o
  un icono propio lleva `--ep-warning-text`. Lo comprueban `src/shell/theme/ionic-greys.contrast.test.ts` y
  `paleWarningInks` de `@erplora/ui/testing`, que el Hub pasa también a sus hojas.
- Un botón de acción cuyo icono se entiende solo no lleva texto visible, esté donde esté: ver «Botones de acción».
- Ningún prefijo `ok-`.
- Una pieza sube a la librería cuando la necesita una segunda app (o el Hub y el SaaS): `src/components/<Nombre>/`,
  con su test, sus textos en `en` y `es`, su export en `src/components/index.ts` y su entrada en este catálogo. Lo que
  solo se repite dentro de una app vive en `apps/<app>/frontend/components/` de esa app.
- Antes de crear un componente en una app se mira este catálogo y los `components/` de la propia app.
- Un componente que ya existe no se copia a otra app: se sube a la librería y se importa.
