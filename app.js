const EPS = 1e-9;

const DATOS_USUARIO = {
  nombre: "Jonathan Josué valle Dávila",
  grupo: "DI12C"
};

function aplicarDatosUsuario() {
  if (typeof document === "undefined") return;
  const mapa = {
    autorNombreHeader: DATOS_USUARIO.nombre,
    autorGrupoHeader: DATOS_USUARIO.grupo,
    autorNombreFooter: DATOS_USUARIO.nombre,
    autorGrupoFooter: DATOS_USUARIO.grupo
  };
  for (const [id, valor] of Object.entries(mapa)) {
    const el = document.getElementById(id);
    if (el) el.textContent = valor;
  }
}

const estadoAplicacion = {
  indicePasoActual: 0,
  verTodosLosPasos: false,
  varianteDiccionario: 0,
  ultimoModeloRender: null,
  ultimosPasosRender: [],
  ultimoResumenContexto: null,
  resultadosTodos: null,
  metodoActivoTodos: "optimo",
  ultimaConfiguracion: {
    objetivo: "minimizar",
    filas: 3,
    columnas: 3,
    nombresOrigenes: ["Origen 1", "Origen 2", "Origen 3"],
    nombresDestinos: ["Destino 1", "Destino 2", "Destino 3"],
    costos: [],
    prohibidas: [],
    ofertas: [],
    demandas: []
  }
};

function esCero(valor) {
  return Math.abs(valor) < EPS;
}

function redondearSiCero(valor) {
  if (Math.abs(valor) < EPS) return 0;
  return Number(valor.toFixed(10));
}

function formatearNumero(valor) {
  if (!Number.isFinite(valor)) return "0";
  const limpio = redondearSiCero(valor);
  return Number.isInteger(limpio) ? String(limpio) : String(Number(limpio.toFixed(4)));
}

function clonarMatriz(matriz) {
  return matriz.map((fila) => [...fila]);
}

function clonarModelo(modelo) {
  return {
    objetivo: modelo.objetivo || "minimizar",
    nombresOrigenes: [...modelo.nombresOrigenes],
    nombresDestinos: [...modelo.nombresDestinos],
    costos: clonarMatriz(modelo.costos),
    prohibidas: modelo.prohibidas
      ? clonarMatriz(modelo.prohibidas)
      : modelo.costos.map((fila) => fila.map(() => false)),
    ofertas: [...modelo.ofertas],
    demandas: [...modelo.demandas],
    costosOpt: modelo.costosOpt ? clonarMatriz(modelo.costosOpt) : null,
    bigM: modelo.bigM || 1e6,
    maxValorReal: modelo.maxValorReal ?? 0
  };
}

function calcularValorRealTotal(asignacion, costos, prohibidas = null) {
  let total = 0;
  for (let i = 0; i < asignacion.length; i++) {
    for (let j = 0; j < asignacion[i].length; j++) {
      if (prohibidas && prohibidas[i][j]) continue;
      total += asignacion[i][j] * costos[i][j];
    }
  }
  return redondearSiCero(total);
}

function contarCeldasBasicas(basicas) {
  let contador = 0;
  for (let i = 0; i < basicas.length; i++) {
    for (let j = 0; j < basicas[i].length; j++) {
      if (basicas[i][j]) contador++;
    }
  }
  return contador;
}

function registrarPaso(pasos, { fase, titulo, explicacion, formula, asignacion, costos, prohibidas }) {
  if (!pasos) return;
  pasos.push({
    numero: pasos.length + 1,
    fase,
    titulo,
    explicacion,
    formula: formula || "",
    asignacion: asignacion ? clonarMatriz(asignacion) : null,
    costoAcumulado: asignacion && costos ? calcularValorRealTotal(asignacion, costos, prohibidas) : null
  });
}

function obtenerObjetivoSeleccionado() {
  const select = document.getElementById("selectObjetivo");
  return select ? select.value : "minimizar";
}

function obtenerModoSeleccionado() {
  const select = document.getElementById("selectModo");
  return select ? select.value : "guiado";
}

function obtenerMetodoSeleccionado() {
  const select = document.getElementById("selectMetodo");
  return select ? select.value : "optimo";
}

const DESCRIPCIONES_MENUS = {
  metodo: {
    optimo: "Inicia con penalizaciones de Vogel y perfecciona mediante multiplicadores u/v y circuitos cerrados.",
    noroesteModi: "Comienza desde la esquina superior izquierda y optimiza con MODI hasta alcanzar el óptimo global.",
    costoMenorModi: "Parte del método de Costo Menor (o mayor margen) y refina con MODI.",
    vogel: "Asigna según la mayor penalización (diferencia entre los dos mejores valores).",
    costoMenor: "Prioriza en cada paso la casilla activa más favorable (sin fase MODI).",
    noroeste: "Distribuye secuencialmente desde la esquina superior izquierda (sin fase MODI).",
    todos: "Ejecuta los 6 métodos a la vez, muestra todas sus matrices finales y permite explorar cada detalle por pestañas."
  },
  objetivo: {
    minimizar: "Determina la ruta de distribución con el gasto acumulado más bajo.",
    maximizar: "Transforma a matriz de costo de oportunidad para obtener la mayor utilidad total."
  },
  modo: {
    guiado: "Detalla fundamentos, ecuaciones, penalizaciones, ciclos y cada movimiento realizado.",
    global: "Muestra directamente el plan final de distribución, valor óptimo y resumen ejecutivo."
  }
};

function actualizarAyudasMenus() {
  const ayudaMetodo = document.getElementById("ayudaMetodo");
  const ayudaObjetivo = document.getElementById("ayudaObjetivo");
  const ayudaModo = document.getElementById("ayudaModo");

  if (ayudaMetodo) {
    ayudaMetodo.textContent = DESCRIPCIONES_MENUS.metodo[obtenerMetodoSeleccionado()] || "";
  }
  if (ayudaObjetivo) {
    ayudaObjetivo.textContent = DESCRIPCIONES_MENUS.objetivo[obtenerObjetivoSeleccionado()] || "";
  }
  if (ayudaModo) {
    ayudaModo.textContent = DESCRIPCIONES_MENUS.modo[obtenerModoSeleccionado()] || "";
  }
}

function debeMostrarComparativa() {
  const check = document.getElementById("checkComparativa");
  return check ? check.checked : false;
}

function escaparAtributo(texto) {
  return String(texto).replace(/"/g, "&quot;");
}

function escaparTexto(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function capturarValoresActualesTabla() {
  const tabla = document.getElementById("tablaEntradaDatos");
  if (!tabla) return null;

  const nombresOrigenes = [];
  const nombresDestinos = [];
  const costos = [];
  const prohibidas = [];
  const ofertas = [];
  const demandas = [];

  let i = 0;
  while (document.getElementById(`nombreOrigen_${i}`)) {
    nombresOrigenes.push(document.getElementById(`nombreOrigen_${i}`).value);
    ofertas.push(document.getElementById(`oferta_${i}`)?.value ?? "");
    const filaC = [];
    const filaP = [];
    let j = 0;
    while (document.getElementById(`costo_${i}_${j}`)) {
      const raw = document.getElementById(`costo_${i}_${j}`).value;
      const parsed = parsearCeldaMatriz(raw);
      filaP.push(parsed.tipo === "prohibida");
      filaC.push(parsed.tipo === "prohibida" ? 0 : raw);
      j++;
    }
    costos.push(filaC);
    prohibidas.push(filaP);
    i++;
  }

  let j = 0;
  while (document.getElementById(`nombreDestino_${j}`)) {
    nombresDestinos.push(document.getElementById(`nombreDestino_${j}`).value);
    demandas.push(document.getElementById(`demanda_${j}`)?.value ?? "");
    j++;
  }

  return { nombresOrigenes, nombresDestinos, costos, prohibidas, ofertas, demandas };
}

function actualizarResumenBalancePrevio() {
  const caja = document.getElementById("estadoBalancePrevio");
  if (!caja) return;

  let sumaO = 0;
  let sumaD = 0;
  let i = 0;
  while (document.getElementById(`oferta_${i}`)) {
    const val = Number(document.getElementById(`oferta_${i}`).value);
    if (Number.isFinite(val) && val > 0) sumaO += val;
    i++;
  }
  let j = 0;
  while (document.getElementById(`demanda_${j}`)) {
    const val = Number(document.getElementById(`demanda_${j}`).value);
    if (Number.isFinite(val) && val > 0) sumaD += val;
    j++;
  }

  sumaO = redondearSiCero(sumaO);
  sumaD = redondearSiCero(sumaD);
  const dif = redondearSiCero(Math.abs(sumaO - sumaD));

  if (esCero(sumaO) && esCero(sumaD)) {
    caja.textContent = "Ingresa las ofertas y demandas para verificar el balance del sistema en tiempo real.";
  } else if (esCero(dif)) {
    caja.textContent = `Balance previo: Oferta total = ${formatearNumero(sumaO)} | Demanda total = ${formatearNumero(sumaD)}. El modelo está balanceado.`;
  } else if (sumaO > sumaD) {
    caja.textContent = `Balance previo: Oferta (${formatearNumero(sumaO)}) > Demanda (${formatearNumero(sumaD)}). Al resolver se agregará un Destino Ficticio de ${formatearNumero(dif)}.`;
  } else {
    caja.textContent = `Balance previo: Demanda (${formatearNumero(sumaD)}) > Oferta (${formatearNumero(sumaO)}). Al resolver se agregará un Origen Ficticio de ${formatearNumero(dif)}.`;
  }
}

function generarTablaEntrada(datosPrecargados = null) {
  const inputFilas = document.getElementById("cantidadOrigenes");
  const inputColumnas = document.getElementById("cantidadDestinos");
  const respaldo = datosPrecargados ? null : capturarValoresActualesTabla();
  const fuente = datosPrecargados || respaldo;

  const filas = datosPrecargados
    ? datosPrecargados.ofertas.length
    : Math.max(1, Math.min(10, parseInt(inputFilas.value, 10) || 3));
  const columnas = datosPrecargados
    ? datosPrecargados.demandas.length
    : Math.max(1, Math.min(10, parseInt(inputColumnas.value, 10) || 3));

  inputFilas.value = filas;
  inputColumnas.value = columnas;

  if (datosPrecargados?.objetivo) {
    const selectObj = document.getElementById("selectObjetivo");
    if (selectObj) {
      selectObj.value = datosPrecargados.objetivo;
      actualizarAyudasMenus();
    }
  }

  const contenedor = document.getElementById("contenedorTablaEntrada");
  let html = '<table class="tabla-transporte" id="tablaEntradaDatos"><thead><tr>';
  html += "<th>Origen \\ Destino</th>";

  for (let j = 0; j < columnas; j++) {
    const nombreDestino = fuente?.nombresDestinos?.[j] || `Destino ${j + 1}`;
    html += `<th>
      <input type="text" class="input-nombre" id="nombreDestino_${j}" value="${escaparAtributo(nombreDestino)}" aria-label="Nombre del destino ${j + 1}" />
    </th>`;
  }

  html += "<th>Oferta</th></tr></thead><tbody>";

  for (let i = 0; i < filas; i++) {
    const nombreOrigen = fuente?.nombresOrigenes?.[i] || `Origen ${i + 1}`;
    const ofertaValor = fuente?.ofertas?.[i] ?? "";

    html += `<tr>`;
    html += `<th scope="row">
      <input type="text" class="input-nombre" id="nombreOrigen_${i}" value="${escaparAtributo(nombreOrigen)}" aria-label="Nombre del origen ${i + 1}" />
    </th>`;

    for (let j = 0; j < columnas; j++) {
      const esProhibida = fuente?.prohibidas?.[i]?.[j] ?? false;
      const costoValor = esProhibida ? "M" : (fuente?.costos?.[i]?.[j] ?? "");
      html += `<td>
        <input type="text" class="input-numero" id="costo_${i}_${j}" value="${escaparAtributo(costoValor)}" placeholder="0" aria-label="Valor unitario de ${escaparAtributo(nombreOrigen)} a ${escaparAtributo(fuente?.nombresDestinos?.[j] ?? `Destino ${j + 1}`)}" />
      </td>`;
    }

    html += `<td>
      <input type="number" step="any" min="0" class="input-numero" id="oferta_${i}" value="${ofertaValor}" placeholder="0" aria-label="Oferta de ${escaparAtributo(nombreOrigen)}" />
    </td>`;
    html += `</tr>`;
  }

  html += `<tr><th>Demanda</th>`;
  for (let j = 0; j < columnas; j++) {
    const demandaValor = fuente?.demandas?.[j] ?? "";
    html += `<td>
      <input type="number" step="any" min="0" class="input-numero" id="demanda_${j}" value="${demandaValor}" placeholder="0" aria-label="Demanda del destino ${j + 1}" />
    </td>`;
  }
  html += `<th>Total</th></tr></tbody></table>`;

  contenedor.innerHTML = html;
  ocultarError();
  actualizarResumenBalancePrevio();
}

function parsearCeldaMatriz(raw) {
  const texto = String(raw ?? "").trim();
  if (texto === "") {
    return { tipo: "vacio", valor: 0 };
  }
  if (/^(m|x|inf|∞|-|prohibida|bloqueada)$/i.test(texto)) {
    return { tipo: "prohibida", valor: 0 };
  }
  const normalizado = texto.replace(",", ".");
  const num = Number(normalizado);
  if (Number.isFinite(num) && num >= 0) {
    return { tipo: "numero", valor: num };
  }
  return { tipo: "invalido", raw: texto };
}

function leerModeloDesdeFormulario() {
  const filas = parseInt(document.getElementById("cantidadOrigenes").value, 10);
  const columnas = parseInt(document.getElementById("cantidadDestinos").value, 10);
  const objetivo = obtenerObjetivoSeleccionado();

  const nombresOrigenes = [];
  const nombresDestinos = [];
  const costos = [];
  const prohibidas = [];
  const ofertas = [];
  const demandas = [];
  const erroresLectura = [];

  for (let i = 0; i < filas; i++) {
    const rawNombreO = document.getElementById(`nombreOrigen_${i}`)?.value.trim();
    const nombreOrigen = rawNombreO || `Origen ${i + 1}`;
    nombresOrigenes.push(nombreOrigen);

    const rawOferta = document.getElementById(`oferta_${i}`)?.value.trim() ?? "";
    if (rawOferta === "") {
      erroresLectura.push(`La oferta de "${nombreOrigen}" está vacía; ingresa un número mayor o igual a 0.`);
      ofertas.push(NaN);
    } else {
      ofertas.push(Number(rawOferta));
    }

    const filaCostos = [];
    const filaProhibidas = [];
    for (let j = 0; j < columnas; j++) {
      const rawCelda = document.getElementById(`costo_${i}_${j}`)?.value ?? "";
      const parsed = parsearCeldaMatriz(rawCelda);
      if (parsed.tipo === "invalido") {
        erroresLectura.push(
          `Valor inválido "${parsed.raw}" en (${nombreOrigen} -> Destino ${j + 1}). Usa un número >= 0 o "M" / "X" para ruta prohibida.`
        );
        filaCostos.push(NaN);
        filaProhibidas.push(false);
      } else if (parsed.tipo === "prohibida") {
        filaCostos.push(0);
        filaProhibidas.push(true);
      } else {
        filaCostos.push(parsed.valor);
        filaProhibidas.push(false);
      }
    }
    costos.push(filaCostos);
    prohibidas.push(filaProhibidas);
  }

  for (let j = 0; j < columnas; j++) {
    const rawNombreD = document.getElementById(`nombreDestino_${j}`)?.value.trim();
    const nombreDestino = rawNombreD || `Destino ${j + 1}`;
    nombresDestinos.push(nombreDestino);

    const rawDemanda = document.getElementById(`demanda_${j}`)?.value.trim() ?? "";
    if (rawDemanda === "") {
      erroresLectura.push(`La demanda de "${nombreDestino}" está vacía; ingresa un número mayor o igual a 0.`);
      demandas.push(NaN);
    } else {
      demandas.push(Number(rawDemanda));
    }
  }

  return {
    objetivo,
    nombresOrigenes,
    nombresDestinos,
    costos,
    prohibidas,
    ofertas,
    demandas,
    erroresLectura
  };
}

function validarModelo(modelo) {
  const errores = [...(modelo.erroresLectura || [])];

  if (modelo.ofertas.length === 0 || modelo.demandas.length === 0) {
    errores.push("Debe existir al menos un origen y un destino.");
  }

  modelo.ofertas.forEach((val, i) => {
    if (!Number.isFinite(val) || val < 0) {
      if (!errores.some((e) => e.includes(`"${modelo.nombresOrigenes[i]}"`))) {
        errores.push(`La oferta de "${modelo.nombresOrigenes[i]}" debe ser un número mayor o igual a 0.`);
      }
    }
  });

  modelo.demandas.forEach((val, j) => {
    if (!Number.isFinite(val) || val < 0) {
      if (!errores.some((e) => e.includes(`"${modelo.nombresDestinos[j]}"`))) {
        errores.push(`La demanda de "${modelo.nombresDestinos[j]}" debe ser un número mayor o igual a 0.`);
      }
    }
  });

  for (let i = 0; i < modelo.costos.length; i++) {
    for (let j = 0; j < modelo.costos[i].length; j++) {
      if (modelo.prohibidas?.[i]?.[j]) continue;
      const costo = modelo.costos[i][j];
      if (!Number.isFinite(costo) || costo < 0) {
        errores.push(
          `El valor en (${modelo.nombresOrigenes[i]} -> ${modelo.nombresDestinos[j]}) debe ser un número mayor o igual a 0.`
        );
      }
    }
  }

  if (errores.length === 0) {
    const sumaOferta = modelo.ofertas.reduce((acc, n) => acc + n, 0);
    const sumaDemanda = modelo.demandas.reduce((acc, n) => acc + n, 0);
    if (sumaOferta <= EPS && sumaDemanda <= EPS) {
      errores.push("La oferta total y la demanda total no pueden ser ambas cero.");
    }
  }

  return errores;
}

function prepararMatrizOptimizacion(modelo) {
  let maxVal = 0;
  for (let i = 0; i < modelo.costos.length; i++) {
    for (let j = 0; j < modelo.costos[i].length; j++) {
      if (!modelo.prohibidas[i][j] && modelo.costos[i][j] > maxVal) {
        maxVal = modelo.costos[i][j];
      }
    }
  }

  const bigM = Math.max(1e6, (maxVal + 1) * 10000);
  const costosOpt = [];

  for (let i = 0; i < modelo.costos.length; i++) {
    const fila = [];
    for (let j = 0; j < modelo.costos[i].length; j++) {
      if (modelo.prohibidas[i][j]) {
        fila.push(bigM);
      } else if (modelo.objetivo === "maximizar") {
        fila.push(redondearSiCero(maxVal - modelo.costos[i][j]));
      } else {
        fila.push(modelo.costos[i][j]);
      }
    }
    costosOpt.push(fila);
  }

  modelo.costosOpt = costosOpt;
  modelo.bigM = bigM;
  modelo.maxValorReal = maxVal;
}

function balancearModelo(modeloOriginal, pasos = null) {
  const modelo = clonarModelo(modeloOriginal);
  const sumaOferta = redondearSiCero(modelo.ofertas.reduce((acc, v) => acc + v, 0));
  const sumaDemanda = redondearSiCero(modelo.demandas.reduce((acc, v) => acc + v, 0));
  const diferencia = redondearSiCero(Math.abs(sumaOferta - sumaDemanda));

  let balanceadoOriginalmente = true;

  if (esCero(diferencia)) {
    registrarPaso(pasos, {
      fase: "Balanceo",
      titulo: "Modelo balanceado",
      explicacion: `La oferta total (${formatearNumero(sumaOferta)}) es igual a la demanda total (${formatearNumero(sumaDemanda)}). No se requieren nodos ficticios.`,
      formula: `Σ Oferta = ${formatearNumero(sumaOferta)}  |  Σ Demanda = ${formatearNumero(sumaDemanda)}`
    });
  } else if (sumaOferta > sumaDemanda) {
    balanceadoOriginalmente = false;
    modelo.nombresDestinos.push("Destino Ficticio");
    modelo.demandas.push(diferencia);
    for (let i = 0; i < modelo.costos.length; i++) {
      modelo.costos[i].push(0);
      modelo.prohibidas[i].push(false);
    }

    registrarPaso(pasos, {
      fase: "Balanceo",
      titulo: "Se agrega Destino Ficticio para balancear",
      explicacion: `La oferta (${formatearNumero(sumaOferta)}) supera a la demanda (${formatearNumero(sumaDemanda)}) por ${formatearNumero(diferencia)} unidades. Se añade "Destino Ficticio" con demanda ${formatearNumero(diferencia)} y valor unitario 0.`,
      formula: `Demanda Ficticia = ${formatearNumero(sumaOferta)} - ${formatearNumero(sumaDemanda)} = ${formatearNumero(diferencia)}`
    });
  } else {
    balanceadoOriginalmente = false;
    modelo.nombresOrigenes.push("Origen Ficticio");
    modelo.ofertas.push(diferencia);
    const nCols = modelo.nombresDestinos.length;
    modelo.costos.push(new Array(nCols).fill(0));
    modelo.prohibidas.push(new Array(nCols).fill(false));

    registrarPaso(pasos, {
      fase: "Balanceo",
      titulo: "Se agrega Origen Ficticio para balancear",
      explicacion: `La demanda (${formatearNumero(sumaDemanda)}) supera a la oferta (${formatearNumero(sumaOferta)}) por ${formatearNumero(diferencia)} unidades. Se añade "Origen Ficticio" con oferta ${formatearNumero(diferencia)} y valor unitario 0.`,
      formula: `Oferta Ficticia = ${formatearNumero(sumaDemanda)} - ${formatearNumero(sumaOferta)} = ${formatearNumero(diferencia)}`
    });
  }

  prepararMatrizOptimizacion(modelo);

  if (modelo.objetivo === "maximizar") {
    registrarPaso(pasos, {
      fase: "Conversión de Objetivo",
      titulo: "Transformación de Maximización a Minimización equivalente",
      explicacion: `Se toma la utilidad máxima disponible (V_max = ${formatearNumero(modelo.maxValorReal)}) y se calcula el costo de oportunidad c'_ij = V_max - u_ij para cada ruta permitida (las rutas ficticias con utilidad 0 quedan con c'_ij = ${formatearNumero(modelo.maxValorReal)}).`,
      formula: `c'_ij = ${formatearNumero(modelo.maxValorReal)} - u_ij`
    });
  }

  return { modelo, balanceadoOriginalmente, diferencia };
}

function inicializarMatricesTrabajo(m, n) {
  return {
    asignacion: Array.from({ length: m }, () => new Array(n).fill(0)),
    basicas: Array.from({ length: m }, () => new Array(n).fill(false))
  };
}

function crearUnionFind(tamano) {
  const padre = Array.from({ length: tamano }, (_, idx) => idx);
  function find(x) {
    while (padre[x] !== x) {
      padre[x] = padre[padre[x]];
      x = padre[x];
    }
    return x;
  }
  function union(a, b) {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return false;
    padre[rb] = ra;
    return true;
  }
  return { find, union };
}

function repararDegeneracionSiAplica(modelo, asignacion, basicas, pasos = null) {
  const m = modelo.ofertas.length;
  const n = modelo.demandas.length;
  const requeridas = m + n - 1;
  let actuales = contarCeldasBasicas(basicas);

  if (actuales >= requeridas) return;

  const uf = crearUnionFind(m + n);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      if (basicas[i][j]) {
        uf.union(i, m + j);
      }
    }
  }

  const candidatas = [];
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      if (!basicas[i][j]) {
        candidatas.push({
          i,
          j,
          prohibida: Boolean(modelo.prohibidas[i][j]),
          costoOpt: modelo.costosOpt[i][j]
        });
      }
    }
  }

  candidatas.sort((a, b) => {
    if (a.prohibida !== b.prohibida) return a.prohibida ? 1 : -1;
    if (Math.abs(a.costoOpt - b.costoOpt) > EPS) return a.costoOpt - b.costoOpt;
    if (a.i !== b.i) return a.i - b.i;
    return a.j - b.j;
  });

  for (const cand of candidatas) {
    if (actuales >= requeridas) break;
    if (uf.union(cand.i, m + cand.j)) {
      basicas[cand.i][cand.j] = true;
      actuales++;

      registrarPaso(pasos, {
        fase: "Ajuste de Degeneración",
        titulo: `Celda básica auxiliar (ε) en (${modelo.nombresOrigenes[cand.i]} -> ${modelo.nombresDestinos[cand.j]})`,
        explicacion: `El número de celdas básicas es menor que m + n - 1 = ${requeridas}. Para evitar degeneración y permitir resolver uᵢ + vⱼ = cᵢⱼ en MODI, se asigna un valor conceptual ε (≈ 0) en una celda independiente sin formar ciclos.`,
        formula: `Básicas = ${actuales} de m + n - 1 = ${requeridas}  |  x = ε (≈ 0)`,
        asignacion,
        costos: modelo.costos,
        prohibidas: modelo.prohibidas
      });
    }
  }
}

function resolverEsquinaNoroeste(modelo, pasos = null) {
  const m = modelo.ofertas.length;
  const n = modelo.demandas.length;
  const ofertaRestante = [...modelo.ofertas];
  const demandaRestante = [...modelo.demandas];
  const { asignacion, basicas } = inicializarMatricesTrabajo(m, n);

  let i = 0;
  let j = 0;

  while (i < m && j < n) {
    const ofertaAntes = ofertaRestante[i];
    const demandaAntes = demandaRestante[j];
    const cantidad = redondearSiCero(Math.min(ofertaAntes, demandaAntes));

    asignacion[i][j] = cantidad;
    basicas[i][j] = true;
    ofertaRestante[i] = redondearSiCero(ofertaAntes - cantidad);
    demandaRestante[j] = redondearSiCero(demandaAntes - cantidad);

    const origenNombre = modelo.nombresOrigenes[i];
    const destinoNombre = modelo.nombresDestinos[j];
    const etiquetaValor = modelo.prohibidas[i][j] ? "M (Prohibida)" : formatearNumero(modelo.costos[i][j]);

    let motivoAvance = "";
    if (esCero(ofertaRestante[i]) && esCero(demandaRestante[j])) {
      motivoAvance = "Se agotan simultáneamente la oferta de la fila y la demanda de la columna; se avanza en fila y columna.";
      i++;
      j++;
    } else if (esCero(ofertaRestante[i])) {
      motivoAvance = `Se agota la oferta de ${origenNombre}; se pasa al siguiente origen.`;
      i++;
    } else {
      motivoAvance = `Se agota la demanda de ${destinoNombre}; se pasa al siguiente destino.`;
      j++;
    }

    registrarPaso(pasos, {
      fase: "Esquina Noroeste",
      titulo: `Asignar ${formatearNumero(cantidad)} en (${origenNombre} -> ${destinoNombre})`,
      explicacion: `Se toma la celda activa más al noroeste (valor unitario: ${etiquetaValor}). ${motivoAvance}`,
      formula: `x = min(${formatearNumero(ofertaAntes)}, ${formatearNumero(demandaAntes)}) = ${formatearNumero(cantidad)}`,
      asignacion,
      costos: modelo.costos,
      prohibidas: modelo.prohibidas
    });
  }

  repararDegeneracionSiAplica(modelo, asignacion, basicas, pasos);
  return { asignacion, basicas };
}

function resolverCostoMenor(modelo, pasos = null) {
  const m = modelo.ofertas.length;
  const n = modelo.demandas.length;
  const ofertaRestante = [...modelo.ofertas];
  const demandaRestante = [...modelo.demandas];
  const { asignacion, basicas } = inicializarMatricesTrabajo(m, n);

  while (true) {
    let mejorCelda = null;

    for (let i = 0; i < m; i++) {
      if (ofertaRestante[i] <= EPS) continue;
      for (let j = 0; j < n; j++) {
        if (demandaRestante[j] <= EPS) continue;
        const costoOpt = modelo.costosOpt[i][j];
        const capacidad = Math.min(ofertaRestante[i], demandaRestante[j]);

        if (
          !mejorCelda ||
          costoOpt < mejorCelda.costoOpt - EPS ||
          (Math.abs(costoOpt - mejorCelda.costoOpt) <= EPS && capacidad > mejorCelda.capacidad + EPS)
        ) {
          mejorCelda = { i, j, costoOpt, capacidad };
        }
      }
    }

    if (!mejorCelda) break;

    const { i, j } = mejorCelda;
    const cantidad = redondearSiCero(Math.min(ofertaRestante[i], demandaRestante[j]));
    asignacion[i][j] = cantidad;
    basicas[i][j] = true;
    ofertaRestante[i] = redondearSiCero(ofertaRestante[i] - cantidad);
    demandaRestante[j] = redondearSiCero(demandaRestante[j] - cantidad);

    const etiquetaValor = modelo.prohibidas[i][j] ? "M (Prohibida)" : formatearNumero(modelo.costos[i][j]);

    registrarPaso(pasos, {
      fase: "Costo Menor",
      titulo: `Asignar ${formatearNumero(cantidad)} en (${modelo.nombresOrigenes[i]} -> ${modelo.nombresDestinos[j]})`,
      explicacion: `Celda activa más favorable con valor real ${etiquetaValor}. En caso de empate se prioriza mayor cantidad asignable.`,
      formula: `Valor unitario = ${etiquetaValor}  |  x = ${formatearNumero(cantidad)}`,
      asignacion,
      costos: modelo.costos,
      prohibidas: modelo.prohibidas
    });
  }

  repararDegeneracionSiAplica(modelo, asignacion, basicas, pasos);
  return { asignacion, basicas };
}

function evaluarLineaVogel(valoresOrdenados) {
  if (valoresOrdenados.length === 0) return { penalizacion: -1, minCosto: Infinity };
  if (valoresOrdenados.length === 1) return { penalizacion: 0, minCosto: valoresOrdenados[0] };
  return {
    penalizacion: redondearSiCero(valoresOrdenados[1] - valoresOrdenados[0]),
    minCosto: valoresOrdenados[0]
  };
}

function resolverAproximacionVogel(modelo, pasos = null) {
  const m = modelo.ofertas.length;
  const n = modelo.demandas.length;
  const ofertaRestante = [...modelo.ofertas];
  const demandaRestante = [...modelo.demandas];
  const { asignacion, basicas } = inicializarMatricesTrabajo(m, n);

  while (true) {
    const filasActivas = [];
    const columnasActivas = [];
    for (let i = 0; i < m; i++) if (ofertaRestante[i] > EPS) filasActivas.push(i);
    for (let j = 0; j < n; j++) if (demandaRestante[j] > EPS) columnasActivas.push(j);

    if (filasActivas.length === 0 || columnasActivas.length === 0) break;

    if (filasActivas.length === 1 || columnasActivas.length === 1) {
      const paresRestantes = [];
      for (const i of filasActivas) {
        for (const j of columnasActivas) {
          paresRestantes.push({ i, j, costoOpt: modelo.costosOpt[i][j] });
        }
      }
      paresRestantes.sort((a, b) => a.costoOpt - b.costoOpt);

      for (const par of paresRestantes) {
        const cantidad = redondearSiCero(Math.min(ofertaRestante[par.i], demandaRestante[par.j]));
        if (cantidad <= EPS) continue;
        asignacion[par.i][par.j] = cantidad;
        basicas[par.i][par.j] = true;
        ofertaRestante[par.i] = redondearSiCero(ofertaRestante[par.i] - cantidad);
        demandaRestante[par.j] = redondearSiCero(demandaRestante[par.j] - cantidad);

        registrarPaso(pasos, {
          fase: "Aproximación de Vogel",
          titulo: `Asignación directa ${formatearNumero(cantidad)} en (${modelo.nombresOrigenes[par.i]} -> ${modelo.nombresDestinos[par.j]})`,
          explicacion: `Solo queda una línea activa; la asignación es obligatoria para cubrir el saldo restante.`,
          formula: `x = ${formatearNumero(cantidad)}`,
          asignacion,
          costos: modelo.costos,
          prohibidas: modelo.prohibidas
        });
      }
      break;
    }

    let mejorCandidato = null;
    const detallePenFilas = [];
    const detallePenCols = [];

    for (const i of filasActivas) {
      const celdasFila = columnasActivas
        .map((j) => ({
          i,
          j,
          costoOpt: modelo.costosOpt[i][j],
          capacidad: Math.min(ofertaRestante[i], demandaRestante[j])
        }))
        .sort((a, b) => {
          if (Math.abs(a.costoOpt - b.costoOpt) > EPS) return a.costoOpt - b.costoOpt;
          return b.capacidad - a.capacidad;
        });

      const evalF = evaluarLineaVogel(celdasFila.map((c) => c.costoOpt));
      detallePenFilas.push(`${modelo.nombresOrigenes[i]}: ${formatearNumero(evalF.penalizacion)}`);
      const celda = celdasFila[0];
      const candidato = {
        tipo: "fila",
        penalizacion: evalF.penalizacion,
        minCosto: evalF.minCosto,
        capacidad: celda.capacidad,
        i: celda.i,
        j: celda.j
      };

      if (esMejorCandidatoVogel(candidato, mejorCandidato)) {
        mejorCandidato = candidato;
      }
    }

    for (const j of columnasActivas) {
      const celdasCol = filasActivas
        .map((i) => ({
          i,
          j,
          costoOpt: modelo.costosOpt[i][j],
          capacidad: Math.min(ofertaRestante[i], demandaRestante[j])
        }))
        .sort((a, b) => {
          if (Math.abs(a.costoOpt - b.costoOpt) > EPS) return a.costoOpt - b.costoOpt;
          return b.capacidad - a.capacidad;
        });

      const evalC = evaluarLineaVogel(celdasCol.map((c) => c.costoOpt));
      detallePenCols.push(`${modelo.nombresDestinos[j]}: ${formatearNumero(evalC.penalizacion)}`);
      const celda = celdasCol[0];
      const candidato = {
        tipo: "columna",
        penalizacion: evalC.penalizacion,
        minCosto: evalC.minCosto,
        capacidad: celda.capacidad,
        i: celda.i,
        j: celda.j
      };

      if (esMejorCandidatoVogel(candidato, mejorCandidato)) {
        mejorCandidato = candidato;
      }
    }

    const { i, j, penalizacion, tipo } = mejorCandidato;
    const cantidad = redondearSiCero(Math.min(ofertaRestante[i], demandaRestante[j]));
    asignacion[i][j] = cantidad;
    basicas[i][j] = true;
    ofertaRestante[i] = redondearSiCero(ofertaRestante[i] - cantidad);
    demandaRestante[j] = redondearSiCero(demandaRestante[j] - cantidad);

    const etiquetaLinea =
      tipo === "fila"
        ? `Fila "${modelo.nombresOrigenes[i]}"`
        : `Columna "${modelo.nombresDestinos[j]}"`;
    const etiquetaValor = modelo.prohibidas[i][j] ? "M (Prohibida)" : formatearNumero(modelo.costos[i][j]);

    registrarPaso(pasos, {
      fase: "Aproximación de Vogel",
      titulo: `Asignar ${formatearNumero(cantidad)} en (${modelo.nombresOrigenes[i]} -> ${modelo.nombresDestinos[j]})`,
      explicacion: `Penalizaciones calculadas -> Filas [${detallePenFilas.join(", ")}] | Columnas [${detallePenCols.join(", ")}]. Gana ${etiquetaLinea} con penalización ${formatearNumero(penalizacion)} y se asigna a su celda más favorable (valor real: ${etiquetaValor}).`,
      formula: `Penalización máx. = ${formatearNumero(penalizacion)}  |  x = ${formatearNumero(cantidad)}`,
      asignacion,
      costos: modelo.costos,
      prohibidas: modelo.prohibidas
    });
  }

  repararDegeneracionSiAplica(modelo, asignacion, basicas, pasos);
  return { asignacion, basicas };
}

function esMejorCandidatoVogel(nuevo, actual) {
  if (!actual) return true;
  if (nuevo.penalizacion > actual.penalizacion + EPS) return true;
  if (Math.abs(nuevo.penalizacion - actual.penalizacion) <= EPS) {
    if (nuevo.minCosto < actual.minCosto - EPS) return true;
    if (Math.abs(nuevo.minCosto - actual.minCosto) <= EPS) {
      return nuevo.capacidad > actual.capacidad + EPS;
    }
  }
  return false;
}

function calcularMultiplicadoresMODI(costosOpt, basicas) {
  const m = costosOpt.length;
  const n = costosOpt[0].length;
  const u = new Array(m).fill(null);
  const v = new Array(n).fill(null);

  u[0] = 0;
  const cola = [{ tipo: "u", idx: 0 }];

  while (cola.length > 0) {
    const actual = cola.shift();
    if (actual.tipo === "u") {
      const i = actual.idx;
      for (let j = 0; j < n; j++) {
        if (basicas[i][j] && v[j] === null) {
          v[j] = costosOpt[i][j] - u[i];
          cola.push({ tipo: "v", idx: j });
        }
      }
    } else {
      const j = actual.idx;
      for (let i = 0; i < m; i++) {
        if (basicas[i][j] && u[i] === null) {
          u[i] = costosOpt[i][j] - v[j];
          cola.push({ tipo: "u", idx: i });
        }
      }
    }
  }

  return { u, v };
}

function encontrarCicloCerrado(basicas, inicioFila, inicioCol) {
  const m = basicas.length;
  const n = basicas[0].length;

  function buscar(camino, buscarHorizontal) {
    const actual = camino[camino.length - 1];

    if (buscarHorizontal) {
      for (let j = 0; j < n; j++) {
        if (j === actual.j) continue;
        if (camino.length >= 4 && actual.i === inicioFila && j === inicioCol) {
          return camino;
        }
        const esValida = basicas[actual.i][j];
        if (esValida && !camino.some((p) => p.i === actual.i && p.j === j)) {
          const res = buscar([...camino, { i: actual.i, j }], false);
          if (res) return res;
        }
      }
    } else {
      for (let i = 0; i < m; i++) {
        if (i === actual.i) continue;
        if (camino.length >= 4 && i === inicioFila && actual.j === inicioCol) {
          return camino;
        }
        const esValida = basicas[i][actual.j];
        if (esValida && !camino.some((p) => p.i === i && p.j === actual.j)) {
          const res = buscar([...camino, { i, j: actual.j }], true);
          if (res) return res;
        }
      }
    }
    return null;
  }

  return buscar([{ i: inicioFila, j: inicioCol }], true);
}

function optimizarConMODI(modelo, estadoInicial, pasos = null) {
  const asignacion = clonarMatriz(estadoInicial.asignacion);
  const basicas = clonarMatriz(estadoInicial.basicas);
  const m = modelo.ofertas.length;
  const n = modelo.demandas.length;

  repararDegeneracionSiAplica(modelo, asignacion, basicas, pasos);

  const maxIteraciones = Math.max(50, m * n * 10);
  let iteracion = 0;
  let iteracionesRealizadas = 0;
  let optimosAlternativos = [];

  while (iteracion < maxIteraciones) {
    iteracion++;
    const { u, v } = calcularMultiplicadoresMODI(modelo.costosOpt, basicas);

    if (u.some((x) => x === null) || v.some((y) => y === null)) {
      registrarPaso(pasos, {
        fase: "Optimización MODI",
        titulo: "Base desconectada al calcular multiplicadores u/v",
        explicacion: "Se intenta reparar la conectividad de la base y continuar.",
        asignacion,
        costos: modelo.costos,
        prohibidas: modelo.prohibidas
      });
      repararDegeneracionSiAplica(modelo, asignacion, basicas, pasos);
      break;
    }

    let peorDelta = 0;
    let celdaEntrante = null;
    const celdasDeltaCero = [];

    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        if (basicas[i][j]) continue;
        const delta = modelo.costosOpt[i][j] - (u[i] + v[j]);
        if (delta < peorDelta - EPS) {
          peorDelta = delta;
          celdaEntrante = { i, j, delta };
        } else if (!modelo.prohibidas[i][j] && Math.abs(delta) <= EPS) {
          celdasDeltaCero.push({ i, j });
        }
      }
    }

    const textoMultiplicadores = `u = [${u.map((x) => formatearNumero(x)).join(", ")}]  |  v = [${v.map((y) => formatearNumero(y)).join(", ")}]`;

    if (!celdaEntrante) {
      optimosAlternativos = celdasDeltaCero;
      const textoAlt =
        optimosAlternativos.length > 0
          ? ` Además, se detectaron ${optimosAlternativos.length} ruta(s) no básica(s) con Δ = 0, lo que indica que existen soluciones óptimas alternativas con el mismo valor total.`
          : "";

      registrarPaso(pasos, {
        fase: "Optimización MODI",
        titulo: "Solución óptima alcanzada",
        explicacion: `Multiplicadores resueltos: ${textoMultiplicadores}. Para todas las celdas no básicas se cumple Δ_ij = c'_ij - (u_i + v_j) >= 0; ningún intercambio mejora la función objetivo.${textoAlt}`,
        formula: `∀ celdas no básicas: c'_ij - (u_i + v_j) >= 0  |  ${textoMultiplicadores}`,
        asignacion,
        costos: modelo.costos,
        prohibidas: modelo.prohibidas
      });
      break;
    }

    const ciclo = encontrarCicloCerrado(basicas, celdaEntrante.i, celdaEntrante.j);
    if (!ciclo || ciclo.length < 4) {
      registrarPaso(pasos, {
        fase: "Optimización MODI",
        titulo: "Ciclo no cerrado en iteración MODI",
        explicacion: "No se pudo cerrar el ciclo alternante para la celda entrante; se conserva la mejor solución obtenida.",
        asignacion,
        costos: modelo.costos,
        prohibidas: modelo.prohibidas
      });
      break;
    }

    let theta = Infinity;
    let idxSaliente = -1;
    for (let idx = 1; idx < ciclo.length; idx += 2) {
      const punto = ciclo[idx];
      const valorActual = asignacion[punto.i][punto.j];
      if (valorActual < theta - EPS) {
        theta = valorActual;
        idxSaliente = idx;
      }
    }

    theta = redondearSiCero(theta);
    basicas[celdaEntrante.i][celdaEntrante.j] = true;

    for (let idx = 0; idx < ciclo.length; idx++) {
      const punto = ciclo[idx];
      if (idx % 2 === 0) {
        asignacion[punto.i][punto.j] = redondearSiCero(asignacion[punto.i][punto.j] + theta);
      } else {
        asignacion[punto.i][punto.j] = redondearSiCero(asignacion[punto.i][punto.j] - theta);
      }
    }

    if (idxSaliente !== -1) {
      const sal = ciclo[idxSaliente];
      asignacion[sal.i][sal.j] = 0;
      basicas[sal.i][sal.j] = false;
    }

    repararDegeneracionSiAplica(modelo, asignacion, basicas, pasos);
    iteracionesRealizadas++;

    const descripcionCiclo = ciclo
      .map((p, idx) => `${idx % 2 === 0 ? "+" : "-"}(${modelo.nombresOrigenes[p.i]}->${modelo.nombresDestinos[p.j]})`)
      .join(" ");

    registrarPaso(pasos, {
      fase: "Optimización MODI",
      titulo: `Iteración ${iteracionesRealizadas}: mejora en (${modelo.nombresOrigenes[celdaEntrante.i]} -> ${modelo.nombresDestinos[celdaEntrante.j]})`,
      explicacion: `Con ${textoMultiplicadores}, el indicador más negativo es Δ = ${formatearNumero(celdaEntrante.delta)} < 0. Se reasignan θ = ${formatearNumero(theta)} unidades en el ciclo cerrado: ${descripcionCiclo}.`,
      formula: `Δ = ${formatearNumero(celdaEntrante.delta)}  |  θ = ${formatearNumero(theta)}  |  ${textoMultiplicadores}`,
      asignacion,
      costos: modelo.costos,
      prohibidas: modelo.prohibidas
    });
  }

  return {
    asignacion,
    basicas,
    iteracionesMODI: iteracionesRealizadas,
    optimosAlternativos
  };
}

function verificarInvariantes(modelo, asignacion, basicas, verificarArbol = true) {
  const m = modelo.ofertas.length;
  const n = modelo.demandas.length;
  const incidencias = [];
  let infactiblePorProhibidas = false;

  for (let i = 0; i < m; i++) {
    let sumaFila = 0;
    for (let j = 0; j < n; j++) {
      if (asignacion[i][j] < -EPS) {
        incidencias.push(`Asignación negativa en (${modelo.nombresOrigenes[i]} -> ${modelo.nombresDestinos[j]}).`);
      }
      if (modelo.prohibidas[i][j] && asignacion[i][j] > EPS) {
        infactiblePorProhibidas = true;
      }
      sumaFila += asignacion[i][j];
    }
    if (Math.abs(sumaFila - modelo.ofertas[i]) > 1e-6) {
      incidencias.push(`La suma asignada en "${modelo.nombresOrigenes[i]}" (${formatearNumero(sumaFila)}) no coincide con su oferta (${formatearNumero(modelo.ofertas[i])}).`);
    }
  }

  for (let j = 0; j < n; j++) {
    let sumaCol = 0;
    for (let i = 0; i < m; i++) {
      sumaCol += asignacion[i][j];
    }
    if (Math.abs(sumaCol - modelo.demandas[j]) > 1e-6) {
      incidencias.push(`La suma asignada en "${modelo.nombresDestinos[j]}" (${formatearNumero(sumaCol)}) no coincide con su demanda (${formatearNumero(modelo.demandas[j])}).`);
    }
  }

  if (verificarArbol && contarCeldasBasicas(basicas) !== m + n - 1) {
    incidencias.push(`Conteo de básicas (${contarCeldasBasicas(basicas)}) distinto de m + n - 1 (${m + n - 1}).`);
  }

  return {
    esValida: incidencias.length === 0 && !infactiblePorProhibidas,
    infactiblePorProhibidas,
    incidencias
  };
}

function ejecutarEstrategia(modeloBalanceado, metodo, pasos = null) {
  let estado;
  if (metodo === "noroeste") {
    estado = resolverEsquinaNoroeste(modeloBalanceado, pasos);
  } else if (metodo === "costoMenor") {
    estado = resolverCostoMenor(modeloBalanceado, pasos);
  } else if (metodo === "vogel") {
    estado = resolverAproximacionVogel(modeloBalanceado, pasos);
  } else if (metodo === "noroesteModi") {
    estado = resolverEsquinaNoroeste(modeloBalanceado, pasos);
    estado = optimizarConMODI(modeloBalanceado, estado, pasos);
  } else if (metodo === "costoMenorModi") {
    estado = resolverCostoMenor(modeloBalanceado, pasos);
    estado = optimizarConMODI(modeloBalanceado, estado, pasos);
  } else {
    estado = resolverAproximacionVogel(modeloBalanceado, pasos);
    estado = optimizarConMODI(modeloBalanceado, estado, pasos);
  }
  return estado;
}

function generarComparativaMetodos(modeloBalanceado) {
  const estrategias = [
    { id: "noroeste", nombre: "Esquina Noroeste (Inicial)" },
    { id: "costoMenor", nombre: "Costo Menor (Inicial)" },
    { id: "vogel", nombre: "Aproximación de Vogel (Inicial)" },
    { id: "noroesteModi", nombre: "Esquina Noroeste + MODI" },
    { id: "costoMenorModi", nombre: "Costo Menor + MODI" },
    { id: "optimo", nombre: "Vogel + MODI (Óptimo)" }
  ];

  const resultados = estrategias.map((est) => {
    const sol = ejecutarEstrategia(modeloBalanceado, est.id, null);
    const inv = verificarInvariantes(modeloBalanceado, sol.asignacion, sol.basicas);
    const valorTotal = calcularValorRealTotal(sol.asignacion, modeloBalanceado.costos, modeloBalanceado.prohibidas);
    return {
      ...est,
      valorTotal,
      iteracionesMODI: sol.iteracionesMODI ?? 0,
      infactible: inv.infactiblePorProhibidas
    };
  });

  const factibles = resultados.filter((r) => !r.infactible);
  let mejorValor = null;
  if (factibles.length > 0) {
    mejorValor =
      modeloBalanceado.objetivo === "maximizar"
        ? Math.max(...factibles.map((r) => r.valorTotal))
        : Math.min(...factibles.map((r) => r.valorTotal));
  }

  return { resultados, mejorValor };
}

function construirFormulacion(modelo, metodo) {
  const terminosObjetivo = [];
  for (let i = 0; i < modelo.nombresOrigenes.length; i++) {
    for (let j = 0; j < modelo.nombresDestinos.length; j++) {
      const coef = modelo.prohibidas[i][j] ? "M" : formatearNumero(modelo.costos[i][j]);
      terminosObjetivo.push(`${coef}·x_${i + 1}${j + 1}`);
    }
  }

  const sumaOferta = redondearSiCero(modelo.ofertas.reduce((acc, v) => acc + v, 0));
  const sumaDemanda = redondearSiCero(modelo.demandas.reduce((acc, v) => acc + v, 0));

  const descripcionesMetodo = {
    noroeste: "Esquina Noroeste: asigna desde (1,1) agotando oferta aᵢ o demanda bⱼ en cada paso.",
    costoMenor: "Costo Mínimo: selecciona en cada iteración la celda activa con menor costo unitario cᵢⱼ (o mayor utilidad).",
    vogel: "Aproximación de Vogel (VAM): prioriza la fila o columna con mayor penalización (diferencia entre los 2 menores costos).",
    noroesteModi: "Esquina Noroeste + MODI: parte de la esquina noroeste y optimiza con uᵢ + vⱼ = cᵢⱼ hasta Δᵢⱼ >= 0.",
    costoMenorModi: "Costo Mínimo + MODI: parte del costo mínimo y optimiza con uᵢ + vⱼ = cᵢⱼ hasta Δᵢⱼ >= 0.",
    optimo: "Vogel + MODI: obtiene solución inicial por Vogel y optimiza mediante uᵢ + vⱼ = cᵢⱼ hasta que Δᵢⱼ = cᵢⱼ - (uᵢ + vⱼ) >= 0.",
    todos: "Ejecución múltiple: resuelve simultáneamente Esquina Noroeste, Costo Menor, Vogel y sus versiones optimizadas con MODI."
  };

  const tipoObjTexto = modelo.objetivo === "maximizar" ? "Maximizar Z" : "Minimizar Z";

  return {
    balance: `Σ aᵢ (Oferta) = ${formatearNumero(sumaOferta)}  vs.  Σ bⱼ (Demanda) = ${formatearNumero(sumaDemanda)}`,
    objetivo: `${tipoObjTexto} = ${terminosObjetivo.join(" + ")}`,
    restricciones: `Oferta: Σⱼ xᵢⱼ = aᵢ (i=1..${modelo.ofertas.length})  |  Demanda: Σᵢ xᵢⱼ = bⱼ (j=1..${modelo.demandas.length})  |  xᵢⱼ >= 0`,
    metodo: descripcionesMetodo[metodo] || descripcionesMetodo.optimo
  };
}

function crearTablaVisual(modelo, asignacion) {
  let html = '<table class="tabla-transporte"><thead><tr><th>Origen \\ Destino</th>';
  for (const destino of modelo.nombresDestinos) {
    html += `<th>${escaparTexto(destino)}</th>`;
  }
  html += "<th>Oferta</th></tr></thead><tbody>";

  for (let i = 0; i < modelo.nombresOrigenes.length; i++) {
    html += `<tr><th>${escaparTexto(modelo.nombresOrigenes[i])}</th>`;
    for (let j = 0; j < modelo.nombresDestinos.length; j++) {
      const cantidad = asignacion[i][j];
      const esProhibida = modelo.prohibidas[i][j];
      const etiquetaValor = esProhibida ? "M (Prohibida)" : `${modelo.objetivo === "maximizar" ? "utilidad" : "costo"}: ${formatearNumero(modelo.costos[i][j])}`;
      const claseActiva = cantidad > EPS ? (esProhibida ? "celda-error" : "celda-asignada") : "";
      html += `<td class="${claseActiva}">
        <span>${formatearNumero(cantidad)}</span>
        <span class="sub-costo">${etiquetaValor}</span>
      </td>`;
    }
    html += `<th>${formatearNumero(modelo.ofertas[i])}</th></tr>`;
  }

  html += "<tr><th>Demanda</th>";
  for (const dem of modelo.demandas) {
    html += `<th>${formatearNumero(dem)}</th>`;
  }
  const total = redondearSiCero(modelo.ofertas.reduce((acc, v) => acc + v, 0));
  html += `<th>${formatearNumero(total)}</th></tr></tbody></table>`;
  return html;
}

function seleccionarMetodoEnVistaTodos(idMetodo) {
  const ctx = estadoAplicacion.resultadosTodos;
  if (!ctx) return;

  const item = ctx.lista.find((r) => r.id === idMetodo) || ctx.lista[0];
  if (!item) return;

  estadoAplicacion.metodoActivoTodos = item.id;

  const botonesTab = document.querySelectorAll("#barraTabsTodos .tab-metodo");
  botonesTab.forEach((btn) => {
    const activo = btn.dataset.metodo === item.id;
    btn.classList.toggle("activo", activo);
    btn.setAttribute("aria-selected", activo ? "true" : "false");
  });

  const contenedorPasos = document.getElementById("contenedorPasos");
  if (ctx.modo === "global") {
    estadoAplicacion.ultimoModeloRender = null;
    estadoAplicacion.ultimosPasosRender = [];
    contenedorPasos.innerHTML = "";
    contenedorPasos.classList.add("oculto");
  } else {
    estadoAplicacion.ultimoModeloRender = ctx.modelo;
    estadoAplicacion.ultimosPasosRender = item.pasos;
    estadoAplicacion.indicePasoActual = 0;
    contenedorPasos.classList.remove("oculto");
    renderizarContenedorPasos();
  }

  estadoAplicacion.ultimoResumenContexto = {
    modelo: ctx.modelo,
    estadoSolucion: item.estadoSolucion,
    invariantes: item.invariantes,
    pasos: item.pasos,
    metodo: item.id,
    balanceadoOriginalmente: ctx.balanceadoOriginalmente
  };
  renderizarResumenFinalDetallado();
}

function renderizarResultados({
  modelo,
  estadoSolucion,
  invariantes,
  comparativa,
  pasos,
  modo,
  metodo,
  balanceadoOriginalmente,
  resultadosTodos = null
}) {
  const seccion = document.getElementById("seccionResultados");
  seccion.classList.remove("oculto");

  const formulacion = construirFormulacion(modelo, metodo);
  document.getElementById("formulaBalance").textContent = formulacion.balance;
  document.getElementById("formulaObjetivo").textContent = formulacion.objetivo;
  document.getElementById("formulaRestricciones").textContent = formulacion.restricciones;
  document.getElementById("formulaMetodo").textContent = formulacion.metodo;

  const notaBalance = balanceadoOriginalmente
    ? ""
    : `<p class="alerta alerta-aviso">Nota: El modelo fue balanceado automáticamente agregando un nodo ficticio con valor 0.</p>`;

  const etiquetaTotal = modelo.objetivo === "maximizar" ? "Ganancia Total Resultante" : "Costo Total Resultante";

  if (metodo === "todos" && resultadosTodos) {
    const factibles = resultadosTodos.filter((r) => !r.invariantes.infactiblePorProhibidas);
    const mejorZ =
      factibles.length > 0
        ? modelo.objetivo === "maximizar"
          ? Math.max(...factibles.map((r) => r.valorTotal))
          : Math.min(...factibles.map((r) => r.valorTotal))
        : null;

    const listaResumen = resultadosTodos
      .map((r) => {
        const estadoTxt = r.invariantes.infactiblePorProhibidas
          ? "Infactible (usa M)"
          : mejorZ !== null && Math.abs(r.valorTotal - mejorZ) <= EPS
            ? `Z = ${formatearNumero(r.valorTotal)} (Óptimo)`
            : `Z = ${formatearNumero(r.valorTotal)}`;
        return `<li><strong>${escaparTexto(r.nombre)}</strong>: ${estadoTxt} | Iteraciones MODI: ${r.estadoSolucion.iteracionesMODI ?? 0}</li>`;
      })
      .join("");

    document.getElementById("resumenSolucion").innerHTML = `
      <h3>${etiquetaTotal} (Mejor Óptimo): ${mejorZ === null ? "Infactible (usa ruta M)" : formatearNumero(mejorZ)}</h3>
      <p>Objetivo: <strong>${modelo.objetivo === "maximizar" ? "Maximizar" : "Minimizar"}</strong> | Modo: <strong>${modo === "guiado" ? "Guiado / Paso a Paso" : "Global / Directo"}</strong> | Método: <strong>Todos los métodos (6 técnicas)</strong></p>
      ${notaBalance}
      <ul>${listaResumen}</ul>
    `;
  } else {
    const { asignacion, optimosAlternativos } = estadoSolucion;
    const valorTotal = calcularValorRealTotal(asignacion, modelo.costos, modelo.prohibidas);
    const etiquetaUnitario = modelo.objetivo === "maximizar" ? "utilidad" : "costo";
    const enviosDetalle = [];

    for (let i = 0; i < modelo.nombresOrigenes.length; i++) {
      for (let j = 0; j < modelo.nombresDestinos.length; j++) {
        if (asignacion[i][j] > EPS) {
          if (modelo.prohibidas[i][j]) {
            enviosDetalle.push(
              `<li><strong>${escaparTexto(modelo.nombresOrigenes[i])} -> ${escaparTexto(modelo.nombresDestinos[j])}</strong>: ${formatearNumero(asignacion[i][j])} unidades en <strong>Ruta Prohibida (M)</strong></li>`
            );
          } else {
            const subtotal = redondearSiCero(asignacion[i][j] * modelo.costos[i][j]);
            enviosDetalle.push(
              `<li><strong>${escaparTexto(modelo.nombresOrigenes[i])}</strong> -> <strong>${escaparTexto(modelo.nombresDestinos[j])}</strong>: ${formatearNumero(asignacion[i][j])} unidades x ${etiquetaUnitario} ${formatearNumero(modelo.costos[i][j])} = <strong>${formatearNumero(subtotal)}</strong></li>`
            );
          }
        }
      }
    }

    let notaEstado = "";
    if (invariantes.infactiblePorProhibidas) {
      notaEstado = `<p class="alerta alerta-error">El modelo es infactible bajo las restricciones de rutas prohibidas: requiere enviar flujo por una ruta marcada como M.</p>`;
    } else if (!invariantes.esValida) {
      notaEstado = `<p class="alerta alerta-error">Se detectaron incidencias de verificación: ${escaparTexto(invariantes.incidencias.join(" | "))}</p>`;
    } else {
      notaEstado = `<p class="alerta alerta-ok">Solución básica factible verificada (ofertas, demandas y condición m + n - 1 cumplidas).</p>`;
    }

    let notaAlternativos = "";
    if (optimosAlternativos && optimosAlternativos.length > 0 && !invariantes.infactiblePorProhibidas) {
      const listaCeldas = optimosAlternativos
        .map((c) => `(${escaparTexto(modelo.nombresOrigenes[c.i])} -> ${escaparTexto(modelo.nombresDestinos[c.j])})`)
        .join(", ");
      notaAlternativos = `<p class="alerta alerta-aviso">Existen soluciones óptimas alternativas con el mismo valor total (Δ = 0 en: ${listaCeldas}).</p>`;
    }

    document.getElementById("resumenSolucion").innerHTML = `
      <h3>${etiquetaTotal}: ${invariantes.infactiblePorProhibidas ? "Infactible (usa ruta M)" : formatearNumero(valorTotal)}</h3>
      <p>Objetivo: <strong>${modelo.objetivo === "maximizar" ? "Maximizar" : "Minimizar"}</strong> | Modo: <strong>${modo === "guiado" ? "Guiado / Paso a Paso" : "Global / Directo"}</strong> | Método: <strong>${escaparTexto(metodo)}</strong></p>
      ${notaEstado}
      ${notaBalance}
      ${notaAlternativos}
      <ul>${enviosDetalle.join("") || "<li>No hay asignaciones positivas.</li>"}</ul>
    `;
  }

  const contComp = document.getElementById("contenedorComparativa");
  if (comparativa) {
    contComp.classList.remove("oculto");
    const filasComp = comparativa.resultados
      .map((r) => {
        const esOptimo = !r.infactible && comparativa.mejorValor !== null && Math.abs(r.valorTotal - comparativa.mejorValor) <= EPS;
        const dif =
          r.infactible || comparativa.mejorValor === null
            ? "-"
            : formatearNumero(Math.abs(r.valorTotal - comparativa.mejorValor));
        return `<tr>
          <td>${escaparTexto(r.nombre)}</td>
          <td>${r.infactible ? "Infactible" : formatearNumero(r.valorTotal)}</td>
          <td>${r.iteracionesMODI}</td>
          <td>${dif}</td>
          <td>${r.infactible ? "Infactible" : esOptimo ? "Óptimo" : "Factible"}</td>
        </tr>`;
      })
      .join("");

    contComp.innerHTML = `
      <h3>Comparativa de Eficiencia entre Métodos</h3>
      <div class="contenedor-tabla">
        <table class="tabla-transporte tabla-comparativa">
          <thead>
            <tr>
              <th>Método</th>
              <th>Valor Total (Z)</th>
              <th>Iteraciones MODI</th>
              <th>Brecha vs. Óptimo</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>${filasComp}</tbody>
        </table>
      </div>
    `;
  } else {
    contComp.innerHTML = "";
    contComp.classList.add("oculto");
  }

  const contTablaFinal = document.getElementById("contenedorTablaFinal");
  const barraTabs = document.getElementById("barraTabsTodos");

  if (metodo === "todos" && resultadosTodos) {
    const tarjetas = resultadosTodos
      .map((r) => {
        const infactible = r.invariantes.infactiblePorProhibidas;
        const badge = infactible ? "Infactible" : `Z = ${formatearNumero(r.valorTotal)}`;
        return `<article class="tarjeta-matriz-metodo">
          <div class="cabecera-matriz-metodo">
            <strong>${escaparTexto(r.nombre)}</strong>
            <span class="insignia-fase">${badge}</span>
          </div>
          <div class="contenedor-tabla">
            ${crearTablaVisual(modelo, r.estadoSolucion.asignacion)}
          </div>
        </article>`;
      })
      .join("");

    contTablaFinal.classList.remove("contenedor-tabla");
    contTablaFinal.innerHTML = `<div class="rejilla-matrices-todos">${tarjetas}</div>`;

    estadoAplicacion.resultadosTodos = {
      modelo,
      modo,
      balanceadoOriginalmente,
      lista: resultadosTodos
    };

    barraTabs.classList.remove("oculto");
    barraTabs.innerHTML = `
      <span class="etiqueta-tabs">Explorar detalle paso a paso y resumen de:</span>
      <div class="grupo-tabs-botones">
        ${resultadosTodos
          .map(
            (r) =>
              `<button type="button" class="tab-metodo" role="tab" data-metodo="${r.id}">${escaparTexto(r.nombre)}</button>`
          )
          .join("")}
      </div>
    `;
    barraTabs.querySelectorAll(".tab-metodo").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarMetodoEnVistaTodos(btn.dataset.metodo));
    });

    seleccionarMetodoEnVistaTodos(estadoAplicacion.metodoActivoTodos || "optimo");
  } else {
    estadoAplicacion.resultadosTodos = null;
    barraTabs.innerHTML = "";
    barraTabs.classList.add("oculto");
    contTablaFinal.classList.add("contenedor-tabla");
    contTablaFinal.innerHTML = crearTablaVisual(modelo, estadoSolucion.asignacion);

    const contenedorPasos = document.getElementById("contenedorPasos");
    if (modo === "global") {
      estadoAplicacion.ultimoModeloRender = null;
      estadoAplicacion.ultimosPasosRender = [];
      contenedorPasos.innerHTML = "";
      contenedorPasos.classList.add("oculto");
    } else {
      estadoAplicacion.ultimoModeloRender = modelo;
      estadoAplicacion.ultimosPasosRender = pasos;
      estadoAplicacion.indicePasoActual = 0;
      contenedorPasos.classList.remove("oculto");
      renderizarContenedorPasos();
    }

    estadoAplicacion.ultimoResumenContexto = {
      modelo,
      estadoSolucion,
      invariantes,
      pasos,
      metodo,
      balanceadoOriginalmente
    };
    renderizarResumenFinalDetallado();
  }

  seccion.scrollIntoView({ behavior: "smooth", block: "start" });
  const tituloRes = document.getElementById("titulo-resultados");
  if (tituloRes) tituloRes.focus({ preventScroll: true });
}

const DICCIONARIO_NARRATIVO = {
  balanceoEquilibrado: [
    (d) =>
      `1. Cuadre de oferta y demanda: Al totalizar los recursos disponibles y los pedidos solicitados se comprobó que Σ aᵢ = ${d.sumaOferta} y Σ bⱼ = ${d.sumaDemanda}. Al coincidir exactamente ambos montos, la red opera en equilibrio y prescinde de filas o columnas ficticias.`,
    (d) =>
      `1. Paridad logística confirmada: La capacidad conjunta (${d.sumaOferta} unidades) empata con el requerimiento global (${d.sumaDemanda} unidades), por lo que la tabla original es autosuficiente y no necesita ajustes artificiales.`,
    (d) =>
      `1. Validación de simetría: Se verificó la igualdad Σ aᵢ = Σ bⱼ (${d.sumaOferta} = ${d.sumaDemanda}), demostrando que el planteamiento está compensado desde su origen.`
  ],
  balanceoFicticioDestino: [
    (d) =>
      `1. Compensación por sobrante de oferta: La disponibilidad conjunta (${d.sumaOferta}) rebasa los pedidos totales (${d.sumaDemanda}) en ${d.diferencia} unidades. Para nivelar la matriz se anexó la columna "Destino Ficticio" con requerimiento ${d.diferencia} y tarifa nula 0 (b_fic = ${d.sumaOferta} - ${d.sumaDemanda} = ${d.diferencia}).`,
    (d) =>
      `1. Absorción de excedente disponible: Dado que sobran ${d.diferencia} unidades (${d.sumaOferta} ofertadas contra ${d.sumaDemanda} demandadas), se habilitó un Destino Ficticio de demanda ${d.diferencia} y costo 0 que retiene el inventario no despachado sin alterar la optimización.`,
    (d) =>
      `1. Nivelación de la red: Al cumplirse Σ aᵢ > Σ bⱼ (${d.sumaOferta} > ${d.sumaDemanda}), se igualaron las sumas creando la columna virtual "Destino Ficticio" por ${d.diferencia} unidades con coeficiente cero.`
  ],
  balanceoFicticioOrigen: [
    (d) =>
      `1. Compensación por faltante de oferta: Los pedidos globales (${d.sumaDemanda}) superan la capacidad disponible (${d.sumaOferta}) en ${d.diferencia} unidades. Por ello se añadió la fila "Origen Ficticio" con oferta ${d.diferencia} y tarifa 0 (a_fic = ${d.sumaDemanda} - ${d.sumaOferta} = ${d.diferencia}).`,
    (d) =>
      `1. Cobertura de demanda insatisfecha: Ante un déficit de ${d.diferencia} unidades entre lo requerido (${d.sumaDemanda}) y lo disponible (${d.sumaOferta}), se incorporó un Origen Ficticio de capacidad ${d.diferencia} y costo unitario nulo para equilibrar el cuadro.`,
    (d) =>
      `1. Nivelación de la red: Como Σ bⱼ > Σ aᵢ (${d.sumaDemanda} > ${d.sumaOferta}), se introdujo la fila virtual "Origen Ficticio" con ${d.diferencia} unidades para emparejar ambos totales en ${d.sumaDemanda}.`
  ],
  conversionMaximizacion: [
    (d) =>
      `2. Adaptación de ganancia a costo relativo: Se localizó el beneficio unitario tope V_max = ${d.maxValorReal} y se recalculó cada celda mediante c'ᵢⱼ = ${d.maxValorReal} - pᵢⱼ. De este modo, minimizar las pérdidas de oportunidad equivale a maximizar el rendimiento real sobre pᵢⱼ.`,
    (d) =>
      `2. Reexpresión del criterio de utilidad: Para emplear los algoritmos estándar de transporte, cada margen pᵢⱼ se tradujo en costo de oportunidad c'ᵢⱼ = ${d.maxValorReal} - pᵢⱼ tomando como techo V_max = ${d.maxValorReal}.`,
    (d) =>
      `2. Dualidad operativa (Maximizar -> Minimizar): Con referencia V_max = ${d.maxValorReal}, se generó la tabla transformada c'ᵢⱼ = V_max - pᵢⱼ; reducir al mínimo dicha tabla asegura obtener el mayor beneficio posible en la matriz original.`
  ],
  noroeste: [
    (d) =>
      `Arranque por Esquina Noroeste: Se inició en la casilla superior izquierda aplicando la regla posicional xᵢⱼ = min(aᵢ, bⱼ) durante ${d.cantidadPasos} movimiento(s), comenzando en ${d.primerPaso}. El reparto preliminar quedó así: ${d.resumenAsignaciones}, arrojando Z = ${d.valorInicial}.`,
    (d) =>
      `Base inicial posicional (Esquina Noroeste): Avanzando por la cuadrícula de oeste a este y de norte a sur sin considerar tarifas (${d.cantidadPasos} envíos desde ${d.primerPaso}), se conformó la asignación de partida: ${d.resumenAsignaciones}, con acumulado Z = ${d.valorInicial}.`,
    (d) =>
      `Asignación secuencial (Esquina Noroeste): Al ir cubriendo fila tras fila y columna tras columna desde ${d.primerPaso}, se fijaron ${d.cantidadPasos} despachos iniciales (${d.resumenAsignaciones}), logrando un punto base de Z = ${d.valorInicial}.`
  ],
  costoMenor: [
    (d) =>
      `Arranque por Costo Mínimo: En cada turno se escogió la ruta habilitada más conveniente (tarifa equivalente más baja, partiendo en ${d.primerPaso}), cerrando ${d.cantidadPasos} envíos: ${d.resumenAsignaciones}, con un valor base de Z = ${d.valorInicial}.`,
    (d) =>
      `Base inicial económica (Costo Mínimo): Dando preferencia a las casillas con menor importe unitario en ${d.cantidadPasos} etapas (empezando por ${d.primerPaso}), se estructuró el plan: ${d.resumenAsignaciones}, alcanzando Z = ${d.valorInicial}.`,
    (d) =>
      `Selección directa (Costo Mínimo): Se colocó el mayor volumen factible xᵢⱼ = min(aᵢ, bⱼ) en las rutas más baratas desde ${d.primerPaso}, resultando en ${d.resumenAsignaciones} con total preliminar Z = ${d.valorInicial}.`
  ],
  vogel: [
    (d) =>
      `Arranque por Aproximación de Vogel (VAM): Se determinaron las diferencias entre los 2 mejores valores de cada fila y columna activa en ${d.cantidadPasos} ronda(s), iniciando en ${d.primerPaso}. Esta heurística produjo la base: ${d.resumenAsignaciones}, con Z = ${d.valorInicial}.`,
    (d) =>
      `Base inicial por penalización (Vogel / VAM): Midiendo el costo de no elegir la mejor ruta en cada línea vigente desde ${d.primerPaso}, se ejecutaron ${d.cantidadPasos} despachos (${d.resumenAsignaciones}), obteniendo una solución de arranque de Z = ${d.valorInicial}.`,
    (d) =>
      `Heurística de penalizaciones (Vogel): Al priorizar en cada paso la fila o columna con mayor brecha de oportunidad y asignar en su celda óptima (partiendo de ${d.primerPaso}), se estableció ${d.resumenAsignaciones} con Z = ${d.valorInicial}.`
  ],
  degeneracion: [
    (d) =>
      `Corrección de degeneración (m + n - 1): Debido a que la base preliminar reunió menos de ${d.requeridas} casillas activas, se insertaron ${d.cantidadEpsilon} celda(s) ficticia(s) con flujo simbólico ε ≈ 0 en ${d.celdasEpsilon} sin formar circuitos, permitiendo despejar uᵢ + vⱼ = cᵢⱼ.`,
    (d) =>
      `Estabilización de la base: Para completar exactamente las m + n - 1 = ${d.requeridas} variables básicas exigidas por MODI, se habilitaron ${d.cantidadEpsilon} casilla(s) de apoyo con cantidad nula ε en ${d.celdasEpsilon} manteniendo un grafo acíclico.`,
    (d) =>
      `Prevención de base incompleta: Se colocaron ${d.cantidadEpsilon} asignación(es) virtual(es) ε (≈ 0) en ${d.celdasEpsilon} para llegar a ${d.requeridas} celdas básicas independientes y evitar bloqueos al calcular los multiplicadores.`
  ],
  modi: [
    (d) =>
      `Optimización exacta con MODI (uᵢ + vⱼ = cᵢⱼ): Se realizaron ${d.iteraciones} ciclo(s) de ajuste (${d.detalleIteraciones}). En la comprobación definitiva con potenciales ${d.multiplicadoresFinales}, todas las rutas vacías arrojaron Δᵢⱼ = cᵢⱼ - (uᵢ + vⱼ) >= 0, validando el óptimo Z = ${d.valorFinal}.`,
    (d) =>
      `Refinamiento por multiplicadores (MODI): Usando los índices ${d.multiplicadoresFinales} y el criterio de mejora marginal Δᵢⱼ >= 0 tras ${d.iteraciones} intercambio(s) en circuito cerrado (${d.detalleIteraciones}), se consolidó el resultado óptimo Z = ${d.valorFinal}.`,
    (d) =>
      `Prueba de optimalidad (MODI): Luego de ${d.iteraciones} pivote(s) sobre lazos alternantes (+ / -) (${d.detalleIteraciones}), los valores duales finales ${d.multiplicadoresFinales} confirmaron que ninguna reasignación mejora Z = ${d.valorFinal}.`
  ],
  cierreOptimo: [
    (d) =>
      `Dictamen final: La distribución definitiva consigue ${d.objetivoTexto} = ${d.valorTotal} a partir de ${d.formulaSumaTotal}, canalizando los envíos por: ${d.rutasActivasTexto}.${d.textoAlternativos}`,
    (d) =>
      `Cierre de resultados: Al evaluar la función objetivo (${d.formulaSumaTotal}), se alcanza ${d.objetivoTexto} = ${d.valorTotal} mediante las rutas operativas: ${d.rutasActivasTexto}.${d.textoAlternativos}`,
    (d) =>
      `Balance conclusivo: El plan óptimo entrega ${d.objetivoTexto} = ${d.valorTotal} (${d.formulaSumaTotal}), cumpliendo íntegramente ofertas y demandas a través de: ${d.rutasActivasTexto}.${d.textoAlternativos}`
  ],
  cierreInfactible: [
    (d) =>
      `Dictamen de infactibilidad: El planteamiento carece de solución válida porque las cuotas de oferta, demanda y bloqueos (M) obligan a utilizar trayectos prohibidos (${d.rutasProhibidasUsadas}).`,
    (d) =>
      `Plan inviable: Es imposible satisfacer todos los envíos evitando las rutas restringidas con M; quedó carga asignada en ${d.rutasProhibidasUsadas}.`,
    (d) =>
      `Alerta de inconsistencia operativa: Las restricciones de rutas bloqueadas (M) impiden cubrir simultáneamente disponibilidades y pedidos sin recurrir a enlaces prohibidos (${d.rutasProhibidasUsadas}).`
  ]
};

function elegirPlantillaDiccionario(claveProceso, varianteIdx) {
  const lista = DICCIONARIO_NARRATIVO[claveProceso];
  if (!lista || lista.length === 0) return () => "";
  const idx = Math.abs(varianteIdx) % lista.length;
  return lista[idx];
}

function construirResumenNarrativoDinamico({ modelo, estadoSolucion, invariantes, pasos, metodo, varianteIdx = 0 }) {
  const parrafos = [];
  const sumaOferta = formatearNumero(modelo.ofertas.reduce((acc, v) => acc + v, 0));
  const sumaDemanda = formatearNumero(modelo.demandas.reduce((acc, v) => acc + v, 0));

  const pasoBalance = pasos.find((p) => p.fase === "Balanceo");
  const totalOfertaNum = redondearSiCero(modelo.ofertas.reduce((acc, v) => acc + v, 0));
  const totalDemandaNum = redondearSiCero(modelo.demandas.reduce((acc, v) => acc + v, 0));

  if (pasoBalance && pasoBalance.titulo.includes("Destino Ficticio")) {
    const difNum = modelo.demandas[modelo.demandas.length - 1];
    parrafos.push(
      elegirPlantillaDiccionario("balanceoFicticioDestino", varianteIdx)({
        sumaOferta: formatearNumero(totalOfertaNum),
        sumaDemanda: formatearNumero(redondearSiCero(totalOfertaNum - difNum)),
        diferencia: formatearNumero(difNum)
      })
    );
  } else if (pasoBalance && pasoBalance.titulo.includes("Origen Ficticio")) {
    const difNum = modelo.ofertas[modelo.ofertas.length - 1];
    parrafos.push(
      elegirPlantillaDiccionario("balanceoFicticioOrigen", varianteIdx)({
        sumaOferta: formatearNumero(redondearSiCero(totalDemandaNum - difNum)),
        sumaDemanda: formatearNumero(totalDemandaNum),
        diferencia: formatearNumero(difNum)
      })
    );
  } else {
    parrafos.push(
      elegirPlantillaDiccionario("balanceoEquilibrado", varianteIdx)({
        sumaOferta,
        sumaDemanda
      })
    );
  }

  if (modelo.objetivo === "maximizar") {
    parrafos.push(
      elegirPlantillaDiccionario("conversionMaximizacion", varianteIdx)({
        maxValorReal: formatearNumero(modelo.maxValorReal)
      })
    );
  }

  let claveMetodoInicial = "vogel";
  let nombreFaseInicial = "Aproximación de Vogel";
  if (metodo === "noroeste" || metodo === "noroesteModi") {
    claveMetodoInicial = "noroeste";
    nombreFaseInicial = "Esquina Noroeste";
  } else if (metodo === "costoMenor" || metodo === "costoMenorModi") {
    claveMetodoInicial = "costoMenor";
    nombreFaseInicial = "Costo Menor";
  }

  const pasosIniciales = pasos.filter((p) => p.fase === nombreFaseInicial);
  if (pasosIniciales.length > 0) {
    const primerPaso = pasosIniciales[0].titulo;
    const ultimoPasoInicial = pasosIniciales[pasosIniciales.length - 1];
    const valorInicial = formatearNumero(ultimoPasoInicial.costoAcumulado ?? 0);
    const resumenAsignaciones = pasosIniciales.map((p) => p.titulo.replace(/^Asignar\s+|^Asignación directa\s+/i, "")).join("; ");
    parrafos.push(
      elegirPlantillaDiccionario(claveMetodoInicial, varianteIdx)({
        cantidadPasos: pasosIniciales.length,
        primerPaso,
        resumenAsignaciones,
        valorInicial
      })
    );
  }

  const pasosDeg = pasos.filter((p) => p.fase === "Ajuste de Degeneración");
  if (pasosDeg.length > 0) {
    const requeridas = modelo.ofertas.length + modelo.demandas.length - 1;
    const celdasEpsilon = pasosDeg
      .map((p) => {
        const match = p.titulo.match(/\(([^)]+)\)$/);
        return match ? `(${match[1]})` : p.titulo;
      })
      .join(", ");
    parrafos.push(
      elegirPlantillaDiccionario("degeneracion", varianteIdx)({
        requeridas,
        cantidadEpsilon: pasosDeg.length,
        celdasEpsilon
      })
    );
  }

  const usaModi = metodo === "optimo" || metodo === "noroesteModi" || metodo === "costoMenorModi";
  if (usaModi) {
    const pasosModi = pasos.filter((p) => p.fase === "Optimización MODI");
    const pasosIter = pasosModi.filter((p) => p.titulo.startsWith("Iteración"));
    const pasoOpt = pasosModi.find((p) => p.titulo.includes("Solución óptima"));
    const multMatch = pasoOpt?.formula?.match(/u = \[[^\]]+\]\s*\|\s*v = \[[^\]]+\]/);
    const multiplicadoresFinales = multMatch ? multMatch[0] : "uᵢ, vⱼ verificados";
    const detalleIteraciones =
      pasosIter.length > 0
        ? pasosIter.map((p) => `${p.titulo} [${p.formula.split("|").slice(0, 2).join("|").trim()}]`).join("; ")
        : "la solución inicial ya cumplía Δᵢⱼ >= 0 sin requerir pivotes";
    const valorFinal = formatearNumero(
      calcularValorRealTotal(estadoSolucion.asignacion, modelo.costos, modelo.prohibidas)
    );

    parrafos.push(
      elegirPlantillaDiccionario("modi", varianteIdx)({
        iteraciones: pasosIter.length,
        detalleIteraciones,
        multiplicadoresFinales,
        valorFinal
      })
    );
  }

  const rutasActivas = [];
  const rutasProhibidasUsadas = [];
  const terminosSuma = [];
  const productosSuma = [];

  for (let i = 0; i < modelo.nombresOrigenes.length; i++) {
    for (let j = 0; j < modelo.nombresDestinos.length; j++) {
      const x = estadoSolucion.asignacion[i][j];
      if (x > EPS) {
        if (modelo.prohibidas[i][j]) {
          rutasProhibidasUsadas.push(`x_${i + 1}${j + 1} (${modelo.nombresOrigenes[i]} -> ${modelo.nombresDestinos[j]}) = ${formatearNumero(x)}`);
        } else {
          const c = modelo.costos[i][j];
          const sub = redondearSiCero(x * c);
          rutasActivas.push(`x_${i + 1}${j + 1} (${modelo.nombresOrigenes[i]} -> ${modelo.nombresDestinos[j]}) = ${formatearNumero(x)}`);
          terminosSuma.push(`(${formatearNumero(x)} × ${formatearNumero(c)})`);
          productosSuma.push(formatearNumero(sub));
        }
      }
    }
  }

  const valorTotal = formatearNumero(
    calcularValorRealTotal(estadoSolucion.asignacion, modelo.costos, modelo.prohibidas)
  );
  const objetivoTexto = modelo.objetivo === "maximizar" ? "Ganancia Total (Z)" : "Costo Total (Z)";
  const formulaSumaTotal =
    terminosSuma.length > 0
      ? `Z = ${terminosSuma.join(" + ")} = ${productosSuma.join(" + ")} = ${valorTotal}`
      : `Z = ${valorTotal}`;

  if (invariantes.infactiblePorProhibidas) {
    parrafos.push(
      elegirPlantillaDiccionario("cierreInfactible", varianteIdx)({
        rutasProhibidasUsadas: rutasProhibidasUsadas.join(", ")
      })
    );
  } else {
    const alts = estadoSolucion.optimosAlternativos || [];
    const textoAlternativos =
      alts.length > 0
        ? ` Nota: Existen ${alts.length} ruta(s) no básica(s) con Δ = 0, por lo que hay soluciones óptimas alternativas con el mismo total.`
        : "";
    parrafos.push(
      elegirPlantillaDiccionario("cierreOptimo", varianteIdx)({
        objetivoTexto,
        valorTotal,
        formulaSumaTotal,
        rutasActivasTexto: rutasActivas.join(", "),
        textoAlternativos
      })
    );
  }

  return {
    parrafos,
    formulaSumaTotal,
    valorTotal,
    objetivoTexto
  };
}

function renderizarResumenFinalDetallado() {
  const contenedor = document.getElementById("resumenFinalDetallado");
  const ctx = estadoAplicacion.ultimoResumenContexto;
  if (!contenedor || !ctx) return;

  const { modelo, estadoSolucion, invariantes, pasos, metodo } = ctx;
  const { asignacion } = estadoSolucion;
  const etiquetaUnit = modelo.objetivo === "maximizar" ? "utilidad" : "costo";

  let cardsVariables = "";
  for (let i = 0; i < modelo.nombresOrigenes.length; i++) {
    for (let j = 0; j < modelo.nombresDestinos.length; j++) {
      const val = asignacion[i][j];
      const esProhibida = modelo.prohibidas[i][j];
      const esBasica = estadoSolucion.basicas?.[i]?.[j] ?? false;
      const claseVar = val > EPS ? "variable-activa" : "variable-cero";
      const sub = esProhibida ? "Ruta M" : formatearNumero(redondearSiCero(val * modelo.costos[i][j]));
      const infoBasica = val <= EPS && esBasica ? " (básica ε)" : "";

      cardsVariables += `
        <div class="tarjeta-variable ${claseVar}">
          <strong>x<sub>${i + 1}${j + 1}</sub> = ${formatearNumero(val)}${infoBasica}</strong>
          <div>${escaparTexto(modelo.nombresOrigenes[i])} &rarr; ${escaparTexto(modelo.nombresDestinos[j])}</div>
          <div>${esProhibida ? "Ruta prohibida (M)" : `${etiquetaUnit}: ${formatearNumero(modelo.costos[i][j])} | subtotal: ${sub}`}</div>
        </div>
      `;
    }
  }

  const narrativa = construirResumenNarrativoDinamico({
    modelo,
    estadoSolucion,
    invariantes,
    pasos,
    metodo,
    varianteIdx: estadoAplicacion.varianteDiccionario
  });

  const parrafosHtml = narrativa.parrafos
    .map((p) => `<p class="parrafo-narrativo">${escaparTexto(p)}</p>`)
    .join("");

  contenedor.innerHTML = `
    <div class="cabecera-pasos">
      <h3>4. Resumen Final: Variables de Decisión, Total y Explicación</h3>
      <button type="button" id="btnCambiarRedaccion" class="boton boton-secundario">
        Cambiar redacción de la explicación
      </button>
    </div>

    <h4>Valor de cada variable (xᵢⱼ)</h4>
    <div class="rejilla-variables">${cardsVariables}</div>

    <h4>${escaparTexto(narrativa.objetivoTexto)}</h4>
    <p class="formula-paso">${escaparTexto(narrativa.formulaSumaTotal)}</p>

    <div class="bloque-narrativa">
      <h4>Explicación detallada del procedimiento</h4>
      ${parrafosHtml}
    </div>
  `;

  document.getElementById("btnCambiarRedaccion")?.addEventListener("click", () => {
    estadoAplicacion.varianteDiccionario++;
    renderizarResumenFinalDetallado();
  });
}

function renderizarContenedorPasos() {
  const contenedorPasos = document.getElementById("contenedorPasos");
  const modelo = estadoAplicacion.ultimoModeloRender;
  const pasos = estadoAplicacion.ultimosPasosRender;

  if (!modelo || !pasos || pasos.length === 0) {
    contenedorPasos.innerHTML = "";
    return;
  }

  const total = pasos.length;
  if (estadoAplicacion.indicePasoActual >= total) {
    estadoAplicacion.indicePasoActual = total - 1;
  }
  if (estadoAplicacion.indicePasoActual < 0) {
    estadoAplicacion.indicePasoActual = 0;
  }

  const etiquetaAcumulado = modelo.objetivo === "maximizar" ? "Ganancia acumulada" : "Costo acumulado";
  const pasosAMostrar = estadoAplicacion.verTodosLosPasos
    ? pasos
    : [pasos[estadoAplicacion.indicePasoActual]];

  let pasosHtml = `
    <div class="cabecera-pasos">
      <h3>Desglose Paso a Paso (Modo Guiado)</h3>
      <div class="controles-pasos" role="toolbar" aria-label="Navegación de pasos en modo guiado">
        <button type="button" id="btnPasoAnterior" class="boton boton-secundario" ${estadoAplicacion.verTodosLosPasos || estadoAplicacion.indicePasoActual === 0 ? "disabled" : ""}>
          &lt; Paso Anterior
        </button>
        <span class="indicador-paso" aria-live="polite">
          ${estadoAplicacion.verTodosLosPasos ? `Mostrando todos (${total} pasos)` : `Paso ${estadoAplicacion.indicePasoActual + 1} de ${total}`}
        </span>
        <button type="button" id="btnPasoSiguiente" class="boton boton-secundario" ${estadoAplicacion.verTodosLosPasos || estadoAplicacion.indicePasoActual >= total - 1 ? "disabled" : ""}>
          Paso Siguiente &gt;
        </button>
        <button type="button" id="btnAlternarVistaPasos" class="boton boton-primario">
          ${estadoAplicacion.verTodosLosPasos ? "Ver Paso a Paso (1 a la vez)" : "Ver Todos los Pasos"}
        </button>
      </div>
    </div>
  `;

  for (const paso of pasosAMostrar) {
    const bloqueAcumulado =
      paso.costoAcumulado !== null && paso.costoAcumulado !== undefined
        ? `<p class="acumulado-paso"><strong>${etiquetaAcumulado} en este paso:</strong> ${formatearNumero(paso.costoAcumulado)}</p>`
        : "";
    pasosHtml += `
      <article class="tarjeta-paso">
        <div class="tarjeta-paso-cabecera">
          <strong>Paso ${paso.numero}: ${escaparTexto(paso.titulo)}</strong>
          <span class="insignia-fase">${escaparTexto(paso.fase)}</span>
        </div>
        <p>${escaparTexto(paso.explicacion)}</p>
        ${paso.formula ? `<p class="formula-paso">${escaparTexto(paso.formula)}</p>` : ""}
        ${bloqueAcumulado}
        ${
          paso.asignacion
            ? `<div class="contenedor-tabla" style="margin-top:0.65rem">${crearTablaVisual(modelo, paso.asignacion)}</div>`
            : ""
        }
      </article>
    `;
  }

  contenedorPasos.innerHTML = pasosHtml;

  document.getElementById("btnPasoAnterior")?.addEventListener("click", () => {
    if (estadoAplicacion.indicePasoActual > 0) {
      estadoAplicacion.indicePasoActual--;
      renderizarContenedorPasos();
    }
  });
  document.getElementById("btnPasoSiguiente")?.addEventListener("click", () => {
    if (estadoAplicacion.indicePasoActual < total - 1) {
      estadoAplicacion.indicePasoActual++;
      renderizarContenedorPasos();
    }
  });
  document.getElementById("btnAlternarVistaPasos")?.addEventListener("click", () => {
    estadoAplicacion.verTodosLosPasos = !estadoAplicacion.verTodosLosPasos;
    renderizarContenedorPasos();
  });
}

function mostrarError(mensajes) {
  const caja = document.getElementById("mensajeValidacion");
  caja.innerHTML = mensajes.map((m) => `<div>- ${escaparTexto(m)}</div>`).join("");
  caja.classList.remove("oculto");
}

function ocultarError() {
  const caja = document.getElementById("mensajeValidacion");
  caja.textContent = "";
  caja.classList.add("oculto");
}

function ejecutarResolucion() {
  ocultarError();
  const modeloEntrada = leerModeloDesdeFormulario();
  const errores = validarModelo(modeloEntrada);

  if (errores.length > 0) {
    mostrarError(errores);
    return;
  }

  estadoAplicacion.ultimaConfiguracion = {
    objetivo: modeloEntrada.objetivo,
    filas: modeloEntrada.ofertas.length,
    columnas: modeloEntrada.demandas.length,
    nombresOrigenes: [...modeloEntrada.nombresOrigenes],
    nombresDestinos: [...modeloEntrada.nombresDestinos],
    costos: clonarMatriz(modeloEntrada.costos),
    prohibidas: clonarMatriz(modeloEntrada.prohibidas),
    ofertas: [...modeloEntrada.ofertas],
    demandas: [...modeloEntrada.demandas]
  };

  const modo = obtenerModoSeleccionado();
  const metodo = obtenerMetodoSeleccionado();
  const pasos = [];

  const { modelo: modeloBalanceado, balanceadoOriginalmente } = balancearModelo(modeloEntrada, pasos);
  const comparativa = debeMostrarComparativa() ? generarComparativaMetodos(modeloBalanceado) : null;

  if (metodo === "todos") {
    const estrategias = [
      { id: "noroeste", nombre: "Esquina Noroeste" },
      { id: "costoMenor", nombre: "Costo Menor" },
      { id: "vogel", nombre: "Aproximación de Vogel (VAM)" },
      { id: "noroesteModi", nombre: "Esquina Noroeste + MODI" },
      { id: "costoMenorModi", nombre: "Costo Menor + MODI" },
      { id: "optimo", nombre: "Vogel + MODI (Óptimo)" }
    ];

    const resultadosTodos = estrategias.map((est) => {
      const pasosMetodo = pasos.map((p) => ({
        ...p,
        asignacion: p.asignacion ? clonarMatriz(p.asignacion) : null
      }));
      const estadoSol = ejecutarEstrategia(modeloBalanceado, est.id, pasosMetodo);
      const inv = verificarInvariantes(modeloBalanceado, estadoSol.asignacion, estadoSol.basicas);
      const valorTotal = calcularValorRealTotal(estadoSol.asignacion, modeloBalanceado.costos, modeloBalanceado.prohibidas);
      return {
        ...est,
        estadoSolucion: estadoSol,
        invariantes: inv,
        valorTotal,
        pasos: pasosMetodo
      };
    });

    const refOptimo = resultadosTodos[resultadosTodos.length - 1];
    renderizarResultados({
      modelo: modeloBalanceado,
      estadoSolucion: refOptimo.estadoSolucion,
      invariantes: refOptimo.invariantes,
      comparativa,
      pasos: refOptimo.pasos,
      modo,
      metodo,
      balanceadoOriginalmente,
      resultadosTodos
    });
    return;
  }

  const estadoSolucion = ejecutarEstrategia(modeloBalanceado, metodo, pasos);
  const invariantes = verificarInvariantes(modeloBalanceado, estadoSolucion.asignacion, estadoSolucion.basicas);

  renderizarResultados({
    modelo: modeloBalanceado,
    estadoSolucion,
    invariantes,
    comparativa,
    pasos,
    modo,
    metodo,
    balanceadoOriginalmente
  });
}

const EJEMPLOS_TRANSPORTE = {
  puertos: {
    objetivo: "minimizar",
    nombresOrigenes: ["Puerto Corinto", "Puerto Sandino", "Puerto Cortés"],
    nombresDestinos: ["Centro León", "Centro Managua", "Centro Granada"],
    costos: [
      [12, 9, 14],
      [7, 11, 10],
      [15, 8, 6]
    ],
    prohibidas: [
      [false, false, false],
      [false, false, false],
      [false, false, false]
    ],
    ofertas: [60, 45, 55],
    demandas: [50, 70, 40]
  },
  agroindustria: {
    objetivo: "minimizar",
    nombresOrigenes: ["Planta Matagalpa", "Planta Jinotega", "Planta Estelí"],
    nombresDestinos: ["Silo Norte", "Silo Central", "Silo Occidente", "Silo Sur"],
    costos: [
      [18, 22, 15, 28],
      [24, 14, 19, 16],
      [12, 26, 21, 17]
    ],
    prohibidas: [
      [false, false, false, false],
      [false, false, false, false],
      [false, false, false, false]
    ],
    ofertas: [25, 35, 30],
    demandas: [20, 25, 15, 30]
  },
  exportacion: {
    objetivo: "maximizar",
    nombresOrigenes: ["Coop. Segovia", "Coop. Boaco", "Coop. Carazo"],
    nombresDestinos: ["Destino Europa", "Destino Norteamérica", "Destino Asia"],
    costos: [
      [28, 34, 25],
      [31, 27, 36],
      [22, 30, 29]
    ],
    prohibidas: [
      [false, false, false],
      [false, false, false],
      [false, false, false]
    ],
    ofertas: [90, 110, 100],
    demandas: [120, 100, 80]
  },
  energia: {
    objetivo: "minimizar",
    nombresOrigenes: ["Subestación Tisma", "Subestación Momotombo", "Subestación Larreynaga"],
    nombresDestinos: ["Sector Industrial", "Sector Comercial", "Sector Residencial"],
    costos: [
      [8, 5, 0],
      [6, 9, 4],
      [0, 7, 3]
    ],
    prohibidas: [
      [false, false, true],
      [false, false, false],
      [true, false, false]
    ],
    ofertas: [50, 65, 45],
    demandas: [40, 55, 45]
  }
};

function cargarEjemploSeleccionado() {
  const selector = document.getElementById("selectorEjemplo");
  const clave = selector ? selector.value : "puertos";
  const datos = EJEMPLOS_TRANSPORTE[clave] || EJEMPLOS_TRANSPORTE.puertos;
  generarTablaEntrada(datos);
}

function cargarEjemploTalleresManagua() {
  generarTablaEntrada(EJEMPLOS_TRANSPORTE.puertos);
}

function limpiarCampos() {
  const inputs = document.querySelectorAll("#contenedorTablaEntrada input.input-numero");
  inputs.forEach((inp) => {
    inp.value = "";
  });
  ocultarError();
  actualizarResumenBalancePrevio();
  document.getElementById("seccionResultados").classList.add("oculto");
  guardarProgresoEnCache();
}

const CLAVE_CACHE_PROGRESO = "transporte_progreso_cache_v2";
let restaurandoDesdeCache = false;

function guardarProgresoEnCache() {
  if (restaurandoDesdeCache || typeof window === "undefined" || !window.localStorage) return;
  try {
    const tabla = capturarValoresActualesTabla();
    if (!tabla) return;

    const seccionRes = document.getElementById("seccionResultados");
    const resultadosVisibles = Boolean(seccionRes && !seccionRes.classList.contains("oculto"));

    const payload = {
      version: 1,
      ejemplo: document.getElementById("selectorEjemplo")?.value || "puertos",
      objetivo: obtenerObjetivoSeleccionado(),
      modo: obtenerModoSeleccionado(),
      metodo: obtenerMetodoSeleccionado(),
      comparativa: debeMostrarComparativa(),
      indicePasoActual: estadoAplicacion.indicePasoActual,
      verTodosLosPasos: estadoAplicacion.verTodosLosPasos,
      metodoActivoTodos: estadoAplicacion.metodoActivoTodos,
      varianteDiccionario: estadoAplicacion.varianteDiccionario,
      resultadosVisibles,
      tabla: {
        objetivo: obtenerObjetivoSeleccionado(),
        nombresOrigenes: tabla.nombresOrigenes,
        nombresDestinos: tabla.nombresDestinos,
        costos: tabla.costos,
        prohibidas: tabla.prohibidas,
        ofertas: tabla.ofertas,
        demandas: tabla.demandas
      }
    };

    window.localStorage.setItem(CLAVE_CACHE_PROGRESO, JSON.stringify(payload));
  } catch {

  }
}

function restaurarProgresoDesdeCache() {
  if (typeof window === "undefined" || !window.localStorage) return false;
  try {
    const raw = window.localStorage.getItem(CLAVE_CACHE_PROGRESO);
    if (!raw) return false;

    const cache = JSON.parse(raw);
    if (!cache || !cache.tabla || !Array.isArray(cache.tabla.ofertas) || !Array.isArray(cache.tabla.demandas)) {
      return false;
    }

    restaurandoDesdeCache = true;

    const selEjemplo = document.getElementById("selectorEjemplo");
    if (selEjemplo && cache.ejemplo) selEjemplo.value = cache.ejemplo;

    const selObj = document.getElementById("selectObjetivo");
    if (selObj && cache.objetivo) selObj.value = cache.objetivo;

    const selModo = document.getElementById("selectModo");
    if (selModo && cache.modo) selModo.value = cache.modo;

    const selMetodo = document.getElementById("selectMetodo");
    if (selMetodo && cache.metodo) selMetodo.value = cache.metodo;

    const checkComp = document.getElementById("checkComparativa");
    if (checkComp && typeof cache.comparativa === "boolean") checkComp.checked = cache.comparativa;

    if (cache.metodoActivoTodos) estadoAplicacion.metodoActivoTodos = cache.metodoActivoTodos;
    if (typeof cache.varianteDiccionario === "number") estadoAplicacion.varianteDiccionario = cache.varianteDiccionario;
    if (typeof cache.verTodosLosPasos === "boolean") estadoAplicacion.verTodosLosPasos = cache.verTodosLosPasos;

    actualizarAyudasMenus();
    generarTablaEntrada(cache.tabla);

    if (cache.resultadosVisibles) {
      ejecutarResolucion();
      if (
        typeof cache.indicePasoActual === "number" &&
        estadoAplicacion.ultimosPasosRender.length > 0
      ) {
        estadoAplicacion.indicePasoActual = Math.max(
          0,
          Math.min(cache.indicePasoActual, estadoAplicacion.ultimosPasosRender.length - 1)
        );
        renderizarContenedorPasos();
      }
    }

    restaurandoDesdeCache = false;
    return true;
  } catch {
    restaurandoDesdeCache = false;
    return false;
  }
}

function reResolverSiVisible() {
  const seccion = document.getElementById("seccionResultados");
  if (seccion && !seccion.classList.contains("oculto")) {
    ejecutarResolucion();
  }
}

function exportarPDF() {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const seccionRes = document.getElementById("seccionResultados");
  if (seccionRes && seccionRes.classList.contains("oculto")) {
    ejecutarResolucion();
    if (seccionRes.classList.contains("oculto")) return;
  }

  const tituloOriginal = document.title;
  const verTodosPrevio = estadoAplicacion.verTodosLosPasos;
  let cambioVistaPasos = false;

  if (
    obtenerModoSeleccionado() === "guiado" &&
    !verTodosPrevio &&
    estadoAplicacion.ultimosPasosRender.length > 0
  ) {
    estadoAplicacion.verTodosLosPasos = true;
    renderizarContenedorPasos();
    cambioVistaPasos = true;
  }

  document.title = DATOS_USUARIO.nombre;

  let restaurado = false;
  const restaurarDespuesDeImprimir = () => {
    if (restaurado) return;
    restaurado = true;
    document.title = tituloOriginal;
    if (cambioVistaPasos) {
      estadoAplicacion.verTodosLosPasos = verTodosPrevio;
      renderizarContenedorPasos();
    }
    window.removeEventListener("afterprint", restaurarDespuesDeImprimir);
  };

  window.addEventListener("afterprint", restaurarDespuesDeImprimir);
  window.print();
  setTimeout(restaurarDespuesDeImprimir, 1000);
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    aplicarDatosUsuario();
    const restaurado = restaurarProgresoDesdeCache();
    if (!restaurado) {
      actualizarAyudasMenus();
      generarTablaEntrada();
    }

    document.getElementById("botonGenerarTabla").addEventListener("click", () => {
      generarTablaEntrada();
      guardarProgresoEnCache();
    });
    document.getElementById("botonCargarEjemplo").addEventListener("click", () => {
      cargarEjemploSeleccionado();
      guardarProgresoEnCache();
    });
    document.getElementById("botonResolver").addEventListener("click", () => {
      ejecutarResolucion();
      guardarProgresoEnCache();
    });
    document.getElementById("botonLimpiar").addEventListener("click", limpiarCampos);
    document.getElementById("botonExportarPdf")?.addEventListener("click", exportarPDF);

    document.getElementById("contenedorTablaEntrada").addEventListener("input", () => {
      actualizarResumenBalancePrevio();
      guardarProgresoEnCache();
    });

    document.getElementById("selectorEjemplo")?.addEventListener("change", guardarProgresoEnCache);

    const controlesReactivos = document.querySelectorAll(
      "#selectObjetivo, #selectModo, #selectMetodo, #checkComparativa"
    );
    controlesReactivos.forEach((ctrl) => {
      ctrl.addEventListener("change", () => {
        actualizarAyudasMenus();
        reResolverSiVisible();
        guardarProgresoEnCache();
      });
    });

    document.getElementById("seccionResultados")?.addEventListener("click", (ev) => {
      if (ev.target.closest("#btnPasoAnterior, #btnPasoSiguiente, #btnAlternarVistaPasos, #btnCambiarRedaccion, .tab-metodo")) {
        guardarProgresoEnCache();
      }
    });

    window.addEventListener("pagehide", guardarProgresoEnCache);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        guardarProgresoEnCache();
      }
    });

    document.addEventListener("keydown", (ev) => {
      const etiqueta = document.activeElement?.tagName;
      if (etiqueta === "INPUT" || etiqueta === "TEXTAREA" || etiqueta === "SELECT") return;
      if (estadoAplicacion.verTodosLosPasos || estadoAplicacion.ultimosPasosRender.length === 0) return;

      if (ev.key === "ArrowLeft" && estadoAplicacion.indicePasoActual > 0) {
        ev.preventDefault();
        estadoAplicacion.indicePasoActual--;
        renderizarContenedorPasos();
      } else if (
        ev.key === "ArrowRight" &&
        estadoAplicacion.indicePasoActual < estadoAplicacion.ultimosPasosRender.length - 1
      ) {
        ev.preventDefault();
        estadoAplicacion.indicePasoActual++;
        renderizarContenedorPasos();
      }
    });
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    balancearModelo,
    resolverEsquinaNoroeste,
    resolverCostoMenor,
    resolverAproximacionVogel,
    optimizarConMODI,
    ejecutarEstrategia,
    verificarInvariantes,
    generarComparativaMetodos,
    calcularValorRealTotal,
    parsearCeldaMatriz,
    validarModelo,
    EJEMPLOS_TRANSPORTE,
    DICCIONARIO_NARRATIVO,
    construirResumenNarrativoDinamico,
    DATOS_USUARIO
  };
}
