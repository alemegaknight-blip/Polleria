import type {
  AuditLog,
  Categoria,
  Comanda,
  ComboConfig,
  ComprobanteElectronico,
  DatabaseState,
  Empresa,
  EntregaDelivery,
  EstacionCocina,
  EstacionCodigo,
  Insumo,
  Mesa,
  ModificadorGrupo,
  MovimientoStock,
  OrdenCompra,
  Pago,
  Producto,
  RecetaEstandar,
  Sucursal,
  TurnoCaja,
  Usuario,
} from "./types";
import { roundPen } from "./types";

export const DEMO_PASSWORD = "Portobello2026!";

const MOD_TERMINO_CARNE: ModificadorGrupo = {
  nombre: "Término de carne",
  obligatorio: true,
  multiple: false,
  opciones: [
    { nombre: "Término 3/4", precioExtra: 0 },
    { nombre: "Bien cocido", precioExtra: 0 },
    { nombre: "Término medio", precioExtra: 0 },
  ],
};

const MOD_SALSAS: ModificadorGrupo = {
  nombre: "Salsas y cremas",
  obligatorio: false,
  multiple: true,
  opciones: [
    { nombre: "Ají de la casa", precioExtra: 0 },
    { nombre: "Chimichurri", precioExtra: 0 },
    { nombre: "Salsa BBQ extra", precioExtra: 2.5 },
    { nombre: "Sin cremas", precioExtra: 0 },
  ],
};

const MOD_GUARNICION: ModificadorGrupo = {
  nombre: "Guarnición",
  obligatorio: false,
  multiple: false,
  opciones: [
    { nombre: "Papas fritas", precioExtra: 0 },
    { nombre: "Ensalada fresca", precioExtra: 0 },
    { nombre: "Arroz con choclo", precioExtra: 2.0 },
  ],
};

const MOD_SALSA_PASTA: ModificadorGrupo = {
  nombre: "Salsa de pasta",
  obligatorio: true,
  multiple: false,
  opciones: [
    { nombre: "Alfredo", precioExtra: 0 },
    { nombre: "Bolognesa", precioExtra: 2.0 },
    { nombre: "Pesto genovés", precioExtra: 2.0 },
    { nombre: "Huancaína", precioExtra: 3.0 },
  ],
};

const MOD_TEMP_BEBIDA: ModificadorGrupo = {
  nombre: "Temperatura",
  obligatorio: false,
  multiple: false,
  opciones: [
    { nombre: "Helada", precioExtra: 0 },
    { nombre: "Sin helar", precioExtra: 0 },
    { nombre: "Con hielo y limón", precioExtra: 0 },
  ],
};

export function createMesasForSucursal(
  empresaId: string,
  sucursalId: string,
  piso1: number,
  piso2: number
): Mesa[] {
  const mesas: Mesa[] = [];
  const caps = [4, 4, 2, 6, 4, 4, 2, 4, 6, 4];

  for (let i = 1; i <= piso1; i++) {
    mesas.push({
      id: `${sucursalId}-m${String(i).padStart(2, "0")}`,
      empresaId,
      sucursalId,
      numero: i,
      codigo: `M${String(i).padStart(2, "0")}`,
      piso: 1,
      capacidad: caps[(i - 1) % caps.length],
      estado: "LIBRE",
      comandaActivaId: null,
    });
  }
  for (let j = 1; j <= piso2; j++) {
    const num = piso1 + j;
    mesas.push({
      id: `${sucursalId}-m${String(num).padStart(2, "0")}`,
      empresaId,
      sucursalId,
      numero: num,
      codigo: `M${String(num).padStart(2, "0")}`,
      piso: 2,
      capacidad: caps[(j - 1) % caps.length],
      estado: "LIBRE",
      comandaActivaId: null,
    });
  }
  return mesas;
}

export function createEstacionesForSucursal(
  empresaId: string,
  sucursalId: string
): EstacionCocina[] {
  const defs: Array<{ codigo: EstacionCodigo; nombre: string; tipoSalida: "KDS" | "TICKET" }> = [
    { codigo: "BRASA_PARRILLA", nombre: "Brasa / Parrilla", tipoSalida: "KDS" },
    { codigo: "PASTAS_CRIOLLOS", nombre: "Pastas / Criollos", tipoSalida: "KDS" },
    { codigo: "PIZZERIA", nombre: "Pizzería", tipoSalida: "KDS" },
    { codigo: "BAR_BEBIDAS", nombre: "Bar / Bebidas", tipoSalida: "TICKET" },
  ];
  return defs.map((d) => ({
    id: `${sucursalId}-est-${d.codigo.toLowerCase()}`,
    empresaId,
    sucursalId,
    codigo: d.codigo,
    nombre: d.nombre,
    tipoSalida: d.tipoSalida,
    activa: true,
  }));
}

export function createPortobelloCatalog(
  empresaId: string,
  sucursalId: string,
  nowIso: string
) {
  const categorias: Categoria[] = [
    { id: `${sucursalId}-cat-piqueos`, empresaId, sucursalId, nombre: "Piqueos y entradas", slug: "piqueos", orden: 1, rangoPrecio: "S/ 19.90 – 29.50" },
    { id: `${sucursalId}-cat-sopas`, empresaId, sucursalId, nombre: "Sopas y criollos", slug: "sopas", orden: 2, rangoPrecio: "S/ 22.90 – 50.50" },
    { id: `${sucursalId}-cat-pastas`, empresaId, sucursalId, nombre: "Pastas y lasañas", slug: "pastas", orden: 3, rangoPrecio: "S/ 24.00 – 98.90" },
    { id: `${sucursalId}-cat-pizzas`, empresaId, sucursalId, nombre: "Pizzas familiares", slug: "pizzas", orden: 4, rangoPrecio: "S/ 34.90 – 90.50" },
    { id: `${sucursalId}-cat-parrillas`, empresaId, sucursalId, nombre: "Parrillas y grill", slug: "parrillas", orden: 5, rangoPrecio: "S/ 43.50 – 77.50" },
    { id: `${sucursalId}-cat-ensaladas`, empresaId, sucursalId, nombre: "Ensaladas y guarniciones", slug: "ensaladas", orden: 6, rangoPrecio: "S/ 8.00 – 34.50" },
    { id: `${sucursalId}-cat-bebidas`, empresaId, sucursalId, nombre: "Bebidas", slug: "bebidas", orden: 7, rangoPrecio: "S/ 5.00 – 14.50" },
  ];

  const insumos: Insumo[] = [
    { id: `${sucursalId}-ins-pollo-brasa`, empresaId, sucursalId, nombre: "Pollo entero aderezado (brasa)", unidad: "unidad", stockActual: 24, stockMinimo: 6, costoUnitarioPen: 18.5, updatedAt: nowIso },
    { id: `${sucursalId}-ins-pechuga`, empresaId, sucursalId, nombre: "Filete de pechuga grill", unidad: "porción", stockActual: 30, stockMinimo: 8, costoUnitarioPen: 9.2, updatedAt: nowIso },
    { id: `${sucursalId}-ins-alitas`, empresaId, sucursalId, nombre: "Alitas marinadas BBQ (x6)", unidad: "porción", stockActual: 20, stockMinimo: 6, costoUnitarioPen: 7.4, updatedAt: nowIso },
    { id: `${sucursalId}-ins-lomo`, empresaId, sucursalId, nombre: "Lomo fino de res (250g)", unidad: "porción", stockActual: 18, stockMinimo: 5, costoUnitarioPen: 19.8, updatedAt: nowIso },
    { id: `${sucursalId}-ins-churrasco`, empresaId, sucursalId, nombre: "Churrasco parrillero (300g)", unidad: "porción", stockActual: 16, stockMinimo: 5, costoUnitarioPen: 15.0, updatedAt: nowIso },
    { id: `${sucursalId}-ins-chuleta`, empresaId, sucursalId, nombre: "Chuleta de cerdo BBQ", unidad: "porción", stockActual: 14, stockMinimo: 5, costoUnitarioPen: 12.2, updatedAt: nowIso },
    { id: `${sucursalId}-ins-costillas`, empresaId, sucursalId, nombre: "Costillas de cerdo BBQ", unidad: "porción", stockActual: 5, stockMinimo: 6, costoUnitarioPen: 18.0, updatedAt: nowIso },
    { id: `${sucursalId}-ins-pasta`, empresaId, sucursalId, nombre: "Pasta artesanal fresca (220g)", unidad: "porción", stockActual: 45, stockMinimo: 10, costoUnitarioPen: 4.5, updatedAt: nowIso },
    { id: `${sucursalId}-ins-lasagna`, empresaId, sucursalId, nombre: "Base lasagna artesanal", unidad: "porción", stockActual: 18, stockMinimo: 5, costoUnitarioPen: 11.5, updatedAt: nowIso },
    { id: `${sucursalId}-ins-masa-pizza`, empresaId, sucursalId, nombre: "Masa pizza familiar artesanal", unidad: "unidad", stockActual: 26, stockMinimo: 8, costoUnitarioPen: 5.5, updatedAt: nowIso },
    { id: `${sucursalId}-ins-mozzarella`, empresaId, sucursalId, nombre: "Queso mozzarella porcionado (150g)", unidad: "porción", stockActual: 38, stockMinimo: 10, costoUnitarioPen: 4.8, updatedAt: nowIso },
    { id: `${sucursalId}-ins-papa`, empresaId, sucursalId, nombre: "Papa para freír porcionada", unidad: "porción", stockActual: 55, stockMinimo: 15, costoUnitarioPen: 2.6, updatedAt: nowIso },
    { id: `${sucursalId}-ins-tequenos`, empresaId, sucursalId, nombre: "Tequeños artesanales (x8)", unidad: "porción", stockActual: 22, stockMinimo: 6, costoUnitarioPen: 5.4, updatedAt: nowIso },
    { id: `${sucursalId}-ins-ensalada`, empresaId, sucursalId, nombre: "Mix lechugas y vegetales frescos", unidad: "porción", stockActual: 32, stockMinimo: 10, costoUnitarioPen: 3.1, updatedAt: nowIso },
    { id: `${sucursalId}-ins-pan-ajo`, empresaId, sucursalId, nombre: "Pan campesino al ajo (x4)", unidad: "porción", stockActual: 30, stockMinimo: 8, costoUnitarioPen: 1.9, updatedAt: nowIso },
    { id: `${sucursalId}-ins-gaseosa`, empresaId, sucursalId, nombre: "Gaseosa personal 500 ml", unidad: "unidad", stockActual: 70, stockMinimo: 18, costoUnitarioPen: 2.4, updatedAt: nowIso },
    { id: `${sucursalId}-ins-agua`, empresaId, sucursalId, nombre: "Agua San Luis 500 ml", unidad: "unidad", stockActual: 45, stockMinimo: 12, costoUnitarioPen: 1.4, updatedAt: nowIso },
    { id: `${sucursalId}-ins-fresa`, empresaId, sucursalId, nombre: "Pulpa de fresa natural", unidad: "porción", stockActual: 22, stockMinimo: 6, costoUnitarioPen: 3.2, updatedAt: nowIso },
  ];

  const costoMap = new Map(insumos.map((i) => [i.id, i.costoUnitarioPen]));

  const comboBrasaConfig: ComboConfig = {
    permitePersonalizar: true,
    slots: [
      {
        titulo: "Estilo de brasa",
        obligatorio: true,
        opciones: [
          { nombre: "Clásico Portobello", precioExtra: 0 },
          { nombre: "Al carbón con chimichurri", precioExtra: 2.0 },
        ],
      },
      {
        titulo: "Guarnición incluida",
        obligatorio: true,
        opciones: [
          { nombre: "Papas fritas crocantes", precioExtra: 0, insumoId: `${sucursalId}-ins-papa`, cantidadInsumo: 1 },
          { nombre: "Ensalada fresca de la casa", precioExtra: 0, insumoId: `${sucursalId}-ins-ensalada`, cantidadInsumo: 1 },
          { nombre: "Mixto (Papas + Ensalada)", precioExtra: 4.5 },
        ],
      },
      {
        titulo: "Agregado / Bebida opcional",
        obligatorio: false,
        opciones: [
          { nombre: "Gaseosa 500 ml", precioExtra: 6.5, insumoId: `${sucursalId}-ins-gaseosa`, cantidadInsumo: 1 },
          { nombre: "Pan al ajo (4 und.)", precioExtra: 7.0, insumoId: `${sucursalId}-ins-pan-ajo`, cantidadInsumo: 1 },
        ],
      },
    ],
  };

  const comboPastaConfig: ComboConfig = {
    permitePersonalizar: true,
    slots: [
      {
        titulo: "Pasta 1",
        obligatorio: true,
        opciones: [
          { nombre: "Spaghetti Alfredo", precioExtra: 0 },
          { nombre: "Fettuccini Huancaína", precioExtra: 3.0 },
          { nombre: "Spaghetti Bolognesa", precioExtra: 2.0 },
        ],
      },
      {
        titulo: "Pasta 2",
        obligatorio: true,
        opciones: [
          { nombre: "Spaghetti Alfredo", precioExtra: 0 },
          { nombre: "Fettuccini Pesto", precioExtra: 2.0 },
          { nombre: "Ravioles Bolognesa", precioExtra: 4.0 },
        ],
      },
      {
        titulo: "Complemento opcional",
        obligatorio: false,
        opciones: [
          { nombre: "Pan al ajo (4 und.)", precioExtra: 6.0, insumoId: `${sucursalId}-ins-pan-ajo`, cantidadInsumo: 1 },
          { nombre: "2 Gaseosas 500 ml", precioExtra: 12.0, insumoId: `${sucursalId}-ins-gaseosa`, cantidadInsumo: 2 },
        ],
      },
    ],
  };

  const comboPizzaConfig: ComboConfig = {
    permitePersonalizar: true,
    slots: [
      {
        titulo: "Pizza Familiar 1",
        obligatorio: true,
        opciones: [
          { nombre: "Americana", precioExtra: 0 },
          { nombre: "Hawaiana", precioExtra: 0 },
          { nombre: "Salami", precioExtra: 3.0 },
        ],
      },
      {
        titulo: "Pizza Familiar 2",
        obligatorio: true,
        opciones: [
          { nombre: "Americana", precioExtra: 0 },
          { nombre: "Portobello Especial", precioExtra: 5.0 },
          { nombre: "Lomo Saltado", precioExtra: 7.0 },
        ],
      },
      {
        titulo: "Extra opcional",
        obligatorio: false,
        opciones: [
          { nombre: "Pan al Ajo", precioExtra: 6.5, insumoId: `${sucursalId}-ins-pan-ajo`, cantidadInsumo: 1 },
        ],
      },
    ],
  };

  interface ProdDef {
    key: string;
    cat: string;
    nombre: string;
    descripcion: string;
    precioPen: number;
    estacionCodigo: EstacionCodigo;
    esCombo?: boolean;
    modificadores?: ModificadorGrupo[];
    comboConfig?: ComboConfig | null;
    receta: Array<{ insumoKey: string; cantidad: number }>;
  }

  const defs: ProdDef[] = [
    // Piqueos (19.90 - 29.50)
    { key: "tequenos", cat: "cat-piqueos", nombre: "Tequeños de Queso (8 und.)", descripcion: "Tequeños crujientes con salsa guacamole de la casa.", precioPen: 19.9, estacionCodigo: "PASTAS_CRIOLLOS", modificadores: [MOD_SALSAS], receta: [{ insumoKey: "ins-tequenos", cantidad: 1 }] },
    { key: "alitas-bbq", cat: "cat-piqueos", nombre: "Alitas BBQ (6 und.)", descripcion: "Alitas glaseadas en salsa barbacoa artesanal.", precioPen: 24.9, estacionCodigo: "BRASA_PARRILLA", modificadores: [MOD_SALSAS], receta: [{ insumoKey: "ins-alitas", cantidad: 1 }] },
    { key: "alitas-papas", cat: "cat-piqueos", nombre: "Alitas BBQ con Papas", descripcion: "6 alitas BBQ acompañadas de papas fritas crocantes.", precioPen: 29.5, estacionCodigo: "BRASA_PARRILLA", modificadores: [MOD_SALSAS], receta: [{ insumoKey: "ins-alitas", cantidad: 1 }, { insumoKey: "ins-papa", cantidad: 1 }] },
    // Sopas y criollos (22.90 - 50.50)
    { key: "sustancia", cat: "cat-sopas", nombre: "Sustancia de Pollo", descripcion: "Caldo tradicional con fideos y verduras frescas.", precioPen: 22.9, estacionCodigo: "PASTAS_CRIOLLOS", receta: [{ insumoKey: "ins-pechuga", cantidad: 0.5 }, { insumoKey: "ins-pasta", cantidad: 0.5 }] },
    { key: "dieta-pollo", cat: "cat-sopas", nombre: "Dieta de Pollo", descripcion: "Sopa reconfortante con pechuga deshilachada y papa amarilla.", precioPen: 24.5, estacionCodigo: "PASTAS_CRIOLLOS", receta: [{ insumoKey: "ins-pechuga", cantidad: 0.5 }] },
    { key: "sopa-criolla", cat: "cat-sopas", nombre: "Sopa Criolla Especial", descripcion: "Carne picada, leche evaporada, huevo y pan tostado.", precioPen: 28.9, estacionCodigo: "PASTAS_CRIOLLOS", receta: [{ insumoKey: "ins-lomo", cantidad: 0.5 }, { insumoKey: "ins-pasta", cantidad: 0.5 }] },
    { key: "chaufa", cat: "cat-sopas", nombre: "Arroz Chaufa de Pollo", descripcion: "Al wok con sillao, huevo, pollo en cubos y cebolla china.", precioPen: 32.0, estacionCodigo: "PASTAS_CRIOLLOS", receta: [{ insumoKey: "ins-pechuga", cantidad: 0.8 }] },
    { key: "lomo-saltado", cat: "cat-sopas", nombre: "Lomo Fino Saltado", descripcion: "Flameado al wok con arroz blanco y papas fritas.", precioPen: 50.5, estacionCodigo: "PASTAS_CRIOLLOS", modificadores: [MOD_TERMINO_CARNE, MOD_GUARNICION], receta: [{ insumoKey: "ins-lomo", cantidad: 1 }, { insumoKey: "ins-papa", cantidad: 1 }] },
    // Pastas y lasañas (24.00 - 98.90)
    { key: "spaghetti", cat: "cat-pastas", nombre: "Spaghetti / Fettuccini Artesanal", descripcion: "Pasta fresca con salsa a elección y queso parmesano.", precioPen: 24.0, estacionCodigo: "PASTAS_CRIOLLOS", modificadores: [MOD_SALSA_PASTA], receta: [{ insumoKey: "ins-pasta", cantidad: 1 }, { insumoKey: "ins-mozzarella", cantidad: 0.5 }] },
    { key: "ravioles", cat: "cat-pastas", nombre: "Ravioles Portobello", descripcion: "Ravioles artesanales rellenos con carne y ricotta.", precioPen: 36.5, estacionCodigo: "PASTAS_CRIOLLOS", modificadores: [MOD_SALSA_PASTA], receta: [{ insumoKey: "ins-pasta", cantidad: 1 }, { insumoKey: "ins-mozzarella", cantidad: 0.5 }] },
    { key: "canelones", cat: "cat-pastas", nombre: "Canelones Gratinados", descripcion: "Canelones horneados con salsa blanca y bolognesa.", precioPen: 38.0, estacionCodigo: "PASTAS_CRIOLLOS", receta: [{ insumoKey: "ins-lasagna", cantidad: 0.8 }, { insumoKey: "ins-mozzarella", cantidad: 0.8 }] },
    { key: "lasagna", cat: "cat-pastas", nombre: "Lasagna Portobello Mixta", descripcion: "Capas de pasta fresca, carne bolognesa, jamón y mozzarella.", precioPen: 42.9, estacionCodigo: "PASTAS_CRIOLLOS", receta: [{ insumoKey: "ins-lasagna", cantidad: 1 }, { insumoKey: "ins-mozzarella", cantidad: 1 }] },
    { key: "combo-pastas-2x1", cat: "cat-pastas", nombre: "Combo 2x1 Pastas Artesanales", descripcion: "Arma 2 pastas artesanales con tus salsas preferidas.", precioPen: 64.9, estacionCodigo: "PASTAS_CRIOLLOS", esCombo: true, comboConfig: comboPastaConfig, receta: [{ insumoKey: "ins-pasta", cantidad: 2 }, { insumoKey: "ins-mozzarella", cantidad: 1 }] },
    { key: "combo-familiar-lasagna", cat: "cat-pastas", nombre: "Combo Familiar Lasagna + Piqueo", descripcion: "2 lasagnas mixtas + tequeños + pan al ajo.", precioPen: 98.9, estacionCodigo: "PASTAS_CRIOLLOS", esCombo: true, comboConfig: comboPastaConfig, receta: [{ insumoKey: "ins-lasagna", cantidad: 2 }, { insumoKey: "ins-tequenos", cantidad: 1 }, { insumoKey: "ins-pan-ajo", cantidad: 1 }] },
    // Pizzas familiares (34.90 - 90.50)
    { key: "pizza-americana", cat: "cat-pizzas", nombre: "Pizza Americana Familiar", descripcion: "Salsa pomodoro, mozzarella fundido y jamón inglés.", precioPen: 34.9, estacionCodigo: "PIZZERIA", receta: [{ insumoKey: "ins-masa-pizza", cantidad: 1 }, { insumoKey: "ins-mozzarella", cantidad: 1.5 }] },
    { key: "pizza-hawaiana", cat: "cat-pizzas", nombre: "Pizza Hawaiana Familiar", descripcion: "Jamón inglés, piña caramelizada y doble mozzarella.", precioPen: 38.9, estacionCodigo: "PIZZERIA", receta: [{ insumoKey: "ins-masa-pizza", cantidad: 1 }, { insumoKey: "ins-mozzarella", cantidad: 1.5 }] },
    { key: "pizza-salami", cat: "cat-pizzas", nombre: "Pizza Salami Familiar", descripcion: "Salami italiano crocante sobre queso mozzarella.", precioPen: 42.9, estacionCodigo: "PIZZERIA", receta: [{ insumoKey: "ins-masa-pizza", cantidad: 1 }, { insumoKey: "ins-mozzarella", cantidad: 1.5 }] },
    { key: "pizza-portobello", cat: "cat-pizzas", nombre: "Pizza Portobello Especial", descripcion: "Champiñones portobello, pepperoni, pimientos y aceitunas.", precioPen: 49.9, estacionCodigo: "PIZZERIA", receta: [{ insumoKey: "ins-masa-pizza", cantidad: 1 }, { insumoKey: "ins-mozzarella", cantidad: 2 }] },
    { key: "pizza-lomo", cat: "cat-pizzas", nombre: "Pizza Lomo Saltado Familiar", descripcion: "Fusión ítalo-peruana con lomo salteado y papas al hilo.", precioPen: 54.9, estacionCodigo: "PIZZERIA", receta: [{ insumoKey: "ins-masa-pizza", cantidad: 1 }, { insumoKey: "ins-mozzarella", cantidad: 1.5 }, { insumoKey: "ins-lomo", cantidad: 0.7 }] },
    { key: "combo-pizzas-2x1", cat: "cat-pizzas", nombre: "Combo 2x1 Pizzas Familiares", descripcion: "Personaliza 2 pizzas familiares para salón o delivery.", precioPen: 90.5, estacionCodigo: "PIZZERIA", esCombo: true, comboConfig: comboPizzaConfig, receta: [{ insumoKey: "ins-masa-pizza", cantidad: 2 }, { insumoKey: "ins-mozzarella", cantidad: 3 }] },
    // Parrillas y grill (43.50 - 77.50)
    { key: "pechuga", cat: "cat-parrillas", nombre: "Pechuga Especial al Grill", descripcion: "Filete de pechuga gratinado con papas y ensalada.", precioPen: 43.5, estacionCodigo: "BRASA_PARRILLA", modificadores: [MOD_GUARNICION, MOD_SALSAS], receta: [{ insumoKey: "ins-pechuga", cantidad: 1 }, { insumoKey: "ins-papa", cantidad: 1 }, { insumoKey: "ins-ensalada", cantidad: 1 }] },
    { key: "combo-medio-pollo", cat: "cat-parrillas", nombre: "Combo 1/2 Pollo a la Brasa", descripcion: "1/2 pollo a la brasa con guarnición y cremas a elección.", precioPen: 45.9, estacionCodigo: "BRASA_PARRILLA", esCombo: true, comboConfig: comboBrasaConfig, modificadores: [MOD_SALSAS], receta: [{ insumoKey: "ins-pollo-brasa", cantidad: 0.5 }, { insumoKey: "ins-papa", cantidad: 1 }] },
    { key: "chuleta", cat: "cat-parrillas", nombre: "Chuleta BBQ a la Parrilla", descripcion: "Chuleta glaseada en salsa BBQ con papas y ensalada.", precioPen: 47.9, estacionCodigo: "BRASA_PARRILLA", modificadores: [MOD_TERMINO_CARNE, MOD_GUARNICION, MOD_SALSAS], receta: [{ insumoKey: "ins-chuleta", cantidad: 1 }, { insumoKey: "ins-papa", cantidad: 1 }] },
    { key: "churrasco", cat: "cat-parrillas", nombre: "Churrasco a la Parrilla", descripcion: "Corte parrillero jugoso al carbón con chimichurri.", precioPen: 52.9, estacionCodigo: "BRASA_PARRILLA", modificadores: [MOD_TERMINO_CARNE, MOD_GUARNICION, MOD_SALSAS], receta: [{ insumoKey: "ins-churrasco", cantidad: 1 }, { insumoKey: "ins-papa", cantidad: 1 }] },
    { key: "costillas", cat: "cat-parrillas", nombre: "Costillas BBQ Portobello", descripcion: "Costillas de cerdo a fuego lento con salsa BBQ de la casa.", precioPen: 62.9, estacionCodigo: "BRASA_PARRILLA", modificadores: [MOD_GUARNICION, MOD_SALSAS], receta: [{ insumoKey: "ins-costillas", cantidad: 1 }, { insumoKey: "ins-papa", cantidad: 1 }] },
    { key: "combo-pollo-entero", cat: "cat-parrillas", nombre: "Combo Familiar 1 Pollo a la Brasa", descripcion: "1 pollo entero a la brasa + papas familiares + ensalada.", precioPen: 74.9, estacionCodigo: "BRASA_PARRILLA", esCombo: true, comboConfig: comboBrasaConfig, modificadores: [MOD_SALSAS], receta: [{ insumoKey: "ins-pollo-brasa", cantidad: 1 }, { insumoKey: "ins-papa", cantidad: 2 }, { insumoKey: "ins-ensalada", cantidad: 1 }] },
    { key: "lomo-fino", cat: "cat-parrillas", nombre: "Lomo Fino al Grill", descripcion: "Medallón de lomo fino al carbón con guarnición.", precioPen: 77.5, estacionCodigo: "BRASA_PARRILLA", modificadores: [MOD_TERMINO_CARNE, MOD_GUARNICION, MOD_SALSAS], receta: [{ insumoKey: "ins-lomo", cantidad: 1 }, { insumoKey: "ins-papa", cantidad: 1 }] },
    // Ensaladas y guarniciones (8.00 - 34.50)
    { key: "pan-ajo", cat: "cat-ensaladas", nombre: "Pan al Ajo (4 und.)", descripcion: "Rebanadas horneadas con mantequilla al ajo.", precioPen: 8.0, estacionCodigo: "PIZZERIA", receta: [{ insumoKey: "ins-pan-ajo", cantidad: 1 }] },
    { key: "papa-frita", cat: "cat-ensaladas", nombre: "Porción de Papa Frita", descripcion: "Papas fritas crocantes recién hechas.", precioPen: 12.0, estacionCodigo: "BRASA_PARRILLA", receta: [{ insumoKey: "ins-papa", cantidad: 1 }] },
    { key: "ensalada-cesar", cat: "cat-ensaladas", nombre: "Ensalada César", descripcion: "Lechuga romana, pollo grill, crutones y parmesano.", precioPen: 28.9, estacionCodigo: "PASTAS_CRIOLLOS", receta: [{ insumoKey: "ins-ensalada", cantidad: 1 }, { insumoKey: "ins-pechuga", cantidad: 0.5 }] },
    { key: "ensalada-portobello", cat: "cat-ensaladas", nombre: "Ensalada Portobello", descripcion: "Mix verde con pollo grill, champiñones y palta.", precioPen: 34.5, estacionCodigo: "PASTAS_CRIOLLOS", receta: [{ insumoKey: "ins-ensalada", cantidad: 1.2 }, { insumoKey: "ins-pechuga", cantidad: 0.7 }] },
    // Bebidas (5.00 - 14.50)
    { key: "agua", cat: "cat-bebidas", nombre: "Agua San Luis 500 ml", descripcion: "Sin gas o con gas.", precioPen: 5.0, estacionCodigo: "BAR_BEBIDAS", modificadores: [MOD_TEMP_BEBIDA], receta: [{ insumoKey: "ins-agua", cantidad: 1 }] },
    { key: "gaseosa", cat: "cat-bebidas", nombre: "Gaseosa 500 ml (Inca Kola / Coca-Cola)", descripcion: "Botella personal helada o sin helar.", precioPen: 7.5, estacionCodigo: "BAR_BEBIDAS", modificadores: [MOD_TEMP_BEBIDA], receta: [{ insumoKey: "ins-gaseosa", cantidad: 1 }] },
    { key: "jugo-fresa", cat: "cat-bebidas", nombre: "Jugo de Fresa Natural", descripcion: "Preparado al instante con fruta fresca.", precioPen: 14.5, estacionCodigo: "BAR_BEBIDAS", modificadores: [MOD_TEMP_BEBIDA], receta: [{ insumoKey: "ins-fresa", cantidad: 1 }] },
  ];

  const productos: Producto[] = [];
  const recetas: RecetaEstandar[] = [];

  for (const d of defs) {
    const productoId = `${sucursalId}-prod-${d.key}`;
    let costoEstimadoPen = 0;
    d.receta.forEach((r, idx) => {
      const insumoId = `${sucursalId}-${r.insumoKey}`;
      costoEstimadoPen += (costoMap.get(insumoId) ?? 0) * r.cantidad;
      recetas.push({
        id: `${productoId}-rec-${idx + 1}`,
        empresaId,
        sucursalId,
        productoId,
        insumoId,
        cantidadPorcion: r.cantidad,
      });
    });

    productos.push({
      id: productoId,
      empresaId,
      sucursalId,
      categoriaId: `${sucursalId}-${d.cat}`,
      nombre: d.nombre,
      descripcion: d.descripcion,
      precioPen: d.precioPen,
      estacionCodigo: d.estacionCodigo,
      esCombo: Boolean(d.esCombo),
      disponible: true,
      modificadores: d.modificadores ?? [],
      comboConfig: d.comboConfig ?? null,
      costoEstimadoPen: roundPen(costoEstimadoPen),
    });
  }

  return { categorias, insumos, productos, recetas };
}

function createBrasasNorteCatalog(
  empresaId: string,
  sucursalId: string,
  nowIso: string
) {
  const categorias: Categoria[] = [
    { id: `${sucursalId}-cat-brasa`, empresaId, sucursalId, nombre: "Pollos a la Brasa", slug: "brasa", orden: 1, rangoPrecio: "S/ 21.00 – 72.00" },
    { id: `${sucursalId}-cat-parrillas`, empresaId, sucursalId, nombre: "Parrillas Norteñas", slug: "parrillas", orden: 2, rangoPrecio: "S/ 36.00 – 65.00" },
    { id: `${sucursalId}-cat-bebidas`, empresaId, sucursalId, nombre: "Bebidas & Chicha", slug: "bebidas", orden: 3, rangoPrecio: "S/ 5.00 – 18.00" },
  ];

  const insumos: Insumo[] = [
    { id: `${sucursalId}-ins-pollo`, empresaId, sucursalId, nombre: "Pollo entero norteño aderezado", unidad: "unidad", stockActual: 18, stockMinimo: 5, costoUnitarioPen: 17.5, updatedAt: nowIso },
    { id: `${sucursalId}-ins-papa`, empresaId, sucursalId, nombre: "Papa huayro para freír", unidad: "porción", stockActual: 40, stockMinimo: 10, costoUnitarioPen: 2.5, updatedAt: nowIso },
    { id: `${sucursalId}-ins-anticucho`, empresaId, sucursalId, nombre: "Corazón de res (anticucho)", unidad: "porción", stockActual: 12, stockMinimo: 4, costoUnitarioPen: 11.0, updatedAt: nowIso },
    { id: `${sucursalId}-ins-chicha`, empresaId, sucursalId, nombre: "Chicha morada jarra 1L", unidad: "litro", stockActual: 14, stockMinimo: 4, costoUnitarioPen: 3.5, updatedAt: nowIso },
  ];

  const productos: Producto[] = [
    {
      id: `${sucursalId}-prod-cuarto-pollo`,
      empresaId,
      sucursalId,
      categoriaId: `${sucursalId}-cat-brasa`,
      nombre: "1/4 Pollo a la Brasa Norteño",
      descripcion: "Con papas huayro, ensalada clásica y ají norteño.",
      precioPen: 21.5,
      estacionCodigo: "BRASA_PARRILLA",
      esCombo: false,
      disponible: true,
      modificadores: [MOD_SALSAS],
      comboConfig: null,
      costoEstimadoPen: 6.88,
    },
    {
      id: `${sucursalId}-prod-pollo-entero`,
      empresaId,
      sucursalId,
      categoriaId: `${sucursalId}-cat-brasa`,
      nombre: "Combo 1 Pollo Norteño Familiar",
      descripcion: "1 pollo entero + papas familiares + jarra de chicha 1L.",
      precioPen: 72.0,
      estacionCodigo: "BRASA_PARRILLA",
      esCombo: true,
      disponible: true,
      modificadores: [MOD_SALSAS],
      comboConfig: {
        permitePersonalizar: true,
        slots: [
          {
            titulo: "Guarnición",
            obligatorio: true,
            opciones: [
              { nombre: "Papas huayro", precioExtra: 0 },
              { nombre: "Papas + Chaufa", precioExtra: 6.0 },
            ],
          },
        ],
      },
      costoEstimadoPen: 26.0,
    },
    {
      id: `${sucursalId}-prod-anticuchos`,
      empresaId,
      sucursalId,
      categoriaId: `${sucursalId}-cat-parrillas`,
      nombre: "Anticuchos Norteños (3 palitos)",
      descripcion: "Con papa dorada, choclo y ají de rocoto.",
      precioPen: 36.0,
      estacionCodigo: "BRASA_PARRILLA",
      esCombo: false,
      disponible: true,
      modificadores: [MOD_SALSAS],
      comboConfig: null,
      costoEstimadoPen: 13.5,
    },
    {
      id: `${sucursalId}-prod-chicha`,
      empresaId,
      sucursalId,
      categoriaId: `${sucursalId}-cat-bebidas`,
      nombre: "Jarra Chicha Morada 1L",
      descripcion: "Chicha morada artesanal bien helada.",
      precioPen: 16.0,
      estacionCodigo: "BAR_BEBIDAS",
      esCombo: false,
      disponible: true,
      modificadores: [MOD_TEMP_BEBIDA],
      comboConfig: null,
      costoEstimadoPen: 3.5,
    },
  ];

  const recetas: RecetaEstandar[] = [
    { id: `${sucursalId}-rec-1`, empresaId, sucursalId, productoId: `${sucursalId}-prod-cuarto-pollo`, insumoId: `${sucursalId}-ins-pollo`, cantidadPorcion: 0.25 },
    { id: `${sucursalId}-rec-2`, empresaId, sucursalId, productoId: `${sucursalId}-prod-cuarto-pollo`, insumoId: `${sucursalId}-ins-papa`, cantidadPorcion: 1 },
    { id: `${sucursalId}-rec-3`, empresaId, sucursalId, productoId: `${sucursalId}-prod-pollo-entero`, insumoId: `${sucursalId}-ins-pollo`, cantidadPorcion: 1 },
    { id: `${sucursalId}-rec-4`, empresaId, sucursalId, productoId: `${sucursalId}-prod-pollo-entero`, insumoId: `${sucursalId}-ins-papa`, cantidadPorcion: 2 },
    { id: `${sucursalId}-rec-5`, empresaId, sucursalId, productoId: `${sucursalId}-prod-pollo-entero`, insumoId: `${sucursalId}-ins-chicha`, cantidadPorcion: 1 },
    { id: `${sucursalId}-rec-6`, empresaId, sucursalId, productoId: `${sucursalId}-prod-anticuchos`, insumoId: `${sucursalId}-ins-anticucho`, cantidadPorcion: 1 },
    { id: `${sucursalId}-rec-7`, empresaId, sucursalId, productoId: `${sucursalId}-prod-chicha`, insumoId: `${sucursalId}-ins-chicha`, cantidadPorcion: 1 },
  ];

  return { categorias, insumos, productos, recetas };
}

export function createInitialSeedState(): DatabaseState {
  const now = new Date();
  const nowIso = now.toISOString();
  const min15Ago = new Date(now.getTime() - 15 * 60 * 1000).toISOString();
  const min45Ago = new Date(now.getTime() - 45 * 60 * 1000).toISOString();
  const min90Ago = new Date(now.getTime() - 90 * 60 * 1000).toISOString();

  // Empresa 1 (Piloto): Portobello Pastas Chicken Grill (inicia con 1 local activo: Santa Beatriz)
  // Empresa 2 (Demo aislamiento): Brasas del Norte (1 local activo: Los Olivos)
  const empresas: Empresa[] = [
    {
      id: "emp-portobello",
      codigo: "PORTOBELLO",
      nombreComercial: "PORTOBELLO Pastas Chicken Grill",
      razonSocial: "POR_COMPLETAR",
      ruc: "POR_COMPLETAR",
      rubro: "Pollería, parrillas, pastas artesanales y pizzas",
      plan: "PILOTO",
      activa: true,
      createdAt: min90Ago,
    },
    {
      id: "emp-brasas-norte",
      codigo: "BRASAS_NORTE",
      nombreComercial: "Brasas del Norte — Pollería & Parrillas",
      razonSocial: "BRASAS DEL NORTE SAC (DEMO)",
      ruc: "20601234567",
      rubro: "Pollería tradicional y anticuchos norteños",
      plan: "PRO",
      activa: true,
      createdAt: min90Ago,
    },
  ];

  const sucursales: Sucursal[] = [
    {
      id: "suc-portobello-01",
      empresaId: "emp-portobello",
      codigo: "PB-SB01",
      nombre: "Sede Santa Beatriz (Principal)",
      direccion: "Jr. Montero Rosas 1000, Urb. Santa Beatriz, Lima 15046",
      telefonos: "946 234 405 / (01) 415-8777",
      horario: "Lunes a domingo, 12:00 p. m. – 10:30 p. m.",
      ruc: "POR_COMPLETAR",
      razonSocial: "POR_COMPLETAR",
      sunatOseToken: "POR_COMPLETAR",
      sunatSerieBoleta: "B001",
      sunatSerieFactura: "F001",
      totalPisos: 2,
      totalMesas: 20,
      mesasPiso1: 10,
      mesasPiso2: 10,
      activa: true,
      createdAt: min90Ago,
    },
    {
      id: "suc-bn-01",
      empresaId: "emp-brasas-norte",
      codigo: "BN-LO01",
      nombre: "Sede Los Olivos (Principal)",
      direccion: "Av. Antúnez de Mayolo 845, Los Olivos, Lima",
      telefonos: "987 654 321 / (01) 522-1100",
      horario: "Lunes a domingo, 12:00 p. m. – 11:00 p. m.",
      ruc: "20601234567",
      razonSocial: "BRASAS DEL NORTE SAC (DEMO)",
      sunatOseToken: "DEMO-OSE-ACTIVO",
      sunatSerieBoleta: "B001",
      sunatSerieFactura: "F001",
      totalPisos: 1,
      totalMesas: 10,
      mesasPiso1: 10,
      mesasPiso2: 0,
      activa: true,
      createdAt: min90Ago,
    },
  ];

  const estaciones: EstacionCocina[] = [
    ...createEstacionesForSucursal("emp-portobello", "suc-portobello-01"),
    ...createEstacionesForSucursal("emp-brasas-norte", "suc-bn-01"),
  ];

  const usuarios: Usuario[] = [
    // Software Factory SUPER_ADMIN
    {
      id: "usr-super-01",
      empresaId: null,
      sucursalId: null,
      nombre: "Ing. Ana Morales (Software Factory)",
      correo: "superadmin@factory.pe",
      passwordDemo: DEMO_PASSWORD,
      rol: "SUPER_ADMIN",
      estacionAsignada: null,
      activo: true,
    },
    // Empresa 1: Portobello Pastas Chicken Grill (todos los roles)
    { id: "usr-pb-dueno", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", nombre: "Carlos Mendoza (Dueño Portobello)", correo: "dueno@portobello.pe", passwordDemo: DEMO_PASSWORD, rol: "DUENO", estacionAsignada: null, activo: true },
    { id: "usr-pb-admin", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", nombre: "Lucía Paredes (Admin)", correo: "admin@portobello.pe", passwordDemo: DEMO_PASSWORD, rol: "ADMIN", estacionAsignada: null, activo: true },
    { id: "usr-pb-cajero", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", nombre: "Diego Quispe (Cajero)", correo: "cajero@portobello.pe", passwordDemo: DEMO_PASSWORD, rol: "CAJERO", estacionAsignada: null, activo: true },
    { id: "usr-pb-mozo", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", nombre: "Valeria Rojas (Mozo)", correo: "mozo@portobello.pe", passwordDemo: DEMO_PASSWORD, rol: "MOZO", estacionAsignada: null, activo: true },
    { id: "usr-pb-cocina", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", nombre: "Chef Marco Vega (KDS)", correo: "cocina@portobello.pe", passwordDemo: DEMO_PASSWORD, rol: "COCINA", estacionAsignada: "BRASA_PARRILLA", activo: true },
    { id: "usr-pb-cliente", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", nombre: "Camila Vargas (Cliente Web)", correo: "cliente@portobello.pe", passwordDemo: DEMO_PASSWORD, rol: "CLIENTE", estacionAsignada: null, activo: true },
    { id: "usr-pb-repartidor", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", nombre: "Mateo Silva (Repartidor)", correo: "repartidor@portobello.pe", passwordDemo: DEMO_PASSWORD, rol: "REPARTIDOR", estacionAsignada: null, activo: true },
    // Empresa 2: Brasas del Norte (para probar aislamiento multi-empresa)
    { id: "usr-bn-dueno", empresaId: "emp-brasas-norte", sucursalId: "suc-bn-01", nombre: "Jorge Ramírez (Dueño Brasas del Norte)", correo: "dueno@brasasdelnorte.pe", passwordDemo: DEMO_PASSWORD, rol: "DUENO", estacionAsignada: null, activo: true },
    { id: "usr-bn-admin", empresaId: "emp-brasas-norte", sucursalId: "suc-bn-01", nombre: "Rosa Delgado (Admin Brasas)", correo: "admin@brasasdelnorte.pe", passwordDemo: DEMO_PASSWORD, rol: "ADMIN", estacionAsignada: null, activo: true },
    { id: "usr-bn-cajero", empresaId: "emp-brasas-norte", sucursalId: "suc-bn-01", nombre: "Pedro Huamán (Cajero Brasas)", correo: "cajero@brasasdelnorte.pe", passwordDemo: DEMO_PASSWORD, rol: "CAJERO", estacionAsignada: null, activo: true },
    { id: "usr-bn-mozo", empresaId: "emp-brasas-norte", sucursalId: "suc-bn-01", nombre: "Elena Cruz (Mozo Brasas)", correo: "mozo@brasasdelnorte.pe", passwordDemo: DEMO_PASSWORD, rol: "MOZO", estacionAsignada: null, activo: true },
    { id: "usr-bn-cocina", empresaId: "emp-brasas-norte", sucursalId: "suc-bn-01", nombre: "Chef Raúl (KDS Brasas)", correo: "cocina@brasasdelnorte.pe", passwordDemo: DEMO_PASSWORD, rol: "COCINA", estacionAsignada: "BRASA_PARRILLA", activo: true },
  ];

  const mesasPb = createMesasForSucursal("emp-portobello", "suc-portobello-01", 10, 10);
  const mesasBn = createMesasForSucursal("emp-brasas-norte", "suc-bn-01", 10, 0);

  const catPb = createPortobelloCatalog("emp-portobello", "suc-portobello-01", nowIso);
  const catBn = createBrasasNorteCatalog("emp-brasas-norte", "suc-bn-01", nowIso);

  // Estado operativo inicial realista para Portobello:
  // M02 (Piso 1) OCUPADA en cocina (4 estaciones), M12 (Piso 2) POR_COBRAR
  const m02 = mesasPb.find((m) => m.numero === 2)!;
  m02.estado = "OCUPADA";
  m02.comandaActivaId = "cmd-pb-0003";

  const m12 = mesasPb.find((m) => m.numero === 12)!;
  m12.estado = "POR_COBRAR";
  m12.comandaActivaId = "cmd-pb-0004";

  // Estado operativo inicial independiente para Brasas del Norte (M03 ocupada)
  const bnM03 = mesasBn.find((m) => m.numero === 3)!;
  bnM03.estado = "OCUPADA";
  bnM03.comandaActivaId = "cmd-bn-0002";

  const turnoPbId = "turno-pb-001";
  const turnoBnId = "turno-bn-001";

  const comandas: Comanda[] = [
    // Portobello: pagada Salón
    {
      id: "cmd-pb-0001",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      codigo: "CMD-0001",
      canal: "SALON",
      estado: "PAGADA",
      mesaId: "suc-portobello-01-m01",
      mozoId: "usr-pb-mozo",
      mozoNombre: "Valeria Rojas (Mozo)",
      subtotalPen: 100.0,
      descuentoPen: 0,
      totalPen: 100.0,
      saldoPendientePen: 0,
      notas: "Mesa 1 almuerzo",
      fechaHora: min90Ago,
      updatedAt: min45Ago,
      detalles: [
        { id: "det-pb-1", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", comandaId: "cmd-pb-0001", productoId: "suc-portobello-01-prod-lomo-fino", nombreProducto: "Lomo Fino al Grill", cantidad: 1, precioUnitPen: 77.5, subtotalPen: 77.5, estacionCodigo: "BRASA_PARRILLA", estadoCocina: "LISTO", modificadores: [{ grupo: "Término de carne", opcion: "Término 3/4", precioExtra: 0 }], notas: "", subcuenta: 1, pagado: true, createdAt: min90Ago, updatedAt: min45Ago },
        { id: "det-pb-2", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", comandaId: "cmd-pb-0001", productoId: "suc-portobello-01-prod-jugo-fresa", nombreProducto: "Jugo de Fresa Natural", cantidad: 1, precioUnitPen: 14.5, subtotalPen: 14.5, estacionCodigo: "BAR_BEBIDAS", estadoCocina: "LISTO", modificadores: [], notas: "", subcuenta: 1, pagado: true, createdAt: min90Ago, updatedAt: min45Ago },
        { id: "det-pb-3", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", comandaId: "cmd-pb-0001", productoId: "suc-portobello-01-prod-pan-ajo", nombreProducto: "Pan al Ajo (4 und.)", cantidad: 1, precioUnitPen: 8.0, subtotalPen: 8.0, estacionCodigo: "PIZZERIA", estadoCocina: "LISTO", modificadores: [], notas: "", subcuenta: 1, pagado: true, createdAt: min90Ago, updatedAt: min45Ago },
      ],
    },
    // Portobello: pagada Rappi
    {
      id: "cmd-pb-0002",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      codigo: "CMD-0002",
      canal: "RAPPI",
      estado: "PAGADA",
      mesaId: null,
      mozoId: null,
      mozoNombre: null,
      subtotalPen: 90.5,
      descuentoPen: 0,
      totalPen: 90.5,
      saldoPendientePen: 0,
      notas: "Combo 2x1 Pizzas",
      fechaHora: min90Ago,
      updatedAt: min45Ago,
      detalles: [
        { id: "det-pb-4", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", comandaId: "cmd-pb-0002", productoId: "suc-portobello-01-prod-combo-pizzas-2x1", nombreProducto: "Combo 2x1 Pizzas Familiares", cantidad: 1, precioUnitPen: 90.5, subtotalPen: 90.5, estacionCodigo: "PIZZERIA", estadoCocina: "LISTO", modificadores: [{ grupo: "Pizza Familiar 1", opcion: "Americana", precioExtra: 0 }, { grupo: "Pizza Familiar 2", opcion: "Portobello Especial", precioExtra: 0 }], notas: "", subcuenta: 1, pagado: true, createdAt: min90Ago, updatedAt: min45Ago },
      ],
    },
    // Portobello: M02 activa en las 4 estaciones KDS
    {
      id: "cmd-pb-0003",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      codigo: "CMD-0003",
      canal: "SALON",
      estado: "EN_COCINA",
      mesaId: m02.id,
      mozoId: "usr-pb-mozo",
      mozoNombre: "Valeria Rojas (Mozo)",
      subtotalPen: 111.8,
      descuentoPen: 0,
      totalPen: 111.8,
      saldoPendientePen: 111.8,
      notas: "Mesa mixta Piso 1 (2 subcuentas)",
      fechaHora: min15Ago,
      updatedAt: min15Ago,
      detalles: [
        { id: "det-pb-5", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", comandaId: "cmd-pb-0003", productoId: "suc-portobello-01-prod-combo-medio-pollo", nombreProducto: "Combo 1/2 Pollo a la Brasa", cantidad: 1, precioUnitPen: 45.9, subtotalPen: 45.9, estacionCodigo: "BRASA_PARRILLA", estadoCocina: "EN_PREPARACION", modificadores: [{ grupo: "Guarnición incluida", opcion: "Papas fritas crocantes", precioExtra: 0 }], notas: "Bien dorado", subcuenta: 1, pagado: false, createdAt: min15Ago, updatedAt: min15Ago },
        { id: "det-pb-6", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", comandaId: "cmd-pb-0003", productoId: "suc-portobello-01-prod-lasagna", nombreProducto: "Lasagna Portobello Mixta", cantidad: 1, precioUnitPen: 42.9, subtotalPen: 42.9, estacionCodigo: "PASTAS_CRIOLLOS", estadoCocina: "PENDIENTE", modificadores: [], notas: "", subcuenta: 2, pagado: false, createdAt: min15Ago, updatedAt: min15Ago },
        { id: "det-pb-7", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", comandaId: "cmd-pb-0003", productoId: "suc-portobello-01-prod-gaseosa", nombreProducto: "Gaseosa 500 ml (Inca Kola / Coca-Cola)", cantidad: 2, precioUnitPen: 7.5, subtotalPen: 15.0, estacionCodigo: "BAR_BEBIDAS", estadoCocina: "LISTO", modificadores: [{ grupo: "Temperatura", opcion: "Helada", precioExtra: 0 }], notas: "Inca Kola", subcuenta: 1, pagado: false, createdAt: min15Ago, updatedAt: min15Ago },
        { id: "det-pb-8", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", comandaId: "cmd-pb-0003", productoId: "suc-portobello-01-prod-pan-ajo", nombreProducto: "Pan al Ajo (4 und.)", cantidad: 1, precioUnitPen: 8.0, subtotalPen: 8.0, estacionCodigo: "PIZZERIA", estadoCocina: "PENDIENTE", modificadores: [], notas: "", subcuenta: 2, pagado: false, createdAt: min15Ago, updatedAt: min15Ago },
      ],
    },
    // Portobello: M12 (Piso 2) POR_COBRAR
    {
      id: "cmd-pb-0004",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      codigo: "CMD-0004",
      canal: "SALON",
      estado: "POR_COBRAR",
      mesaId: m12.id,
      mozoId: "usr-pb-mozo",
      mozoNombre: "Valeria Rojas (Mozo)",
      subtotalPen: 67.4,
      descuentoPen: 0,
      totalPen: 67.4,
      saldoPendientePen: 67.4,
      notas: "Piso 2 lista para cobro",
      fechaHora: min45Ago,
      updatedAt: min15Ago,
      detalles: [
        { id: "det-pb-9", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", comandaId: "cmd-pb-0004", productoId: "suc-portobello-01-prod-churrasco", nombreProducto: "Churrasco a la Parrilla", cantidad: 1, precioUnitPen: 52.9, subtotalPen: 52.9, estacionCodigo: "BRASA_PARRILLA", estadoCocina: "LISTO", modificadores: [{ grupo: "Término de carne", opcion: "Término 3/4", precioExtra: 0 }], notas: "", subcuenta: 1, pagado: false, createdAt: min45Ago, updatedAt: min15Ago },
        { id: "det-pb-10", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", comandaId: "cmd-pb-0004", productoId: "suc-portobello-01-prod-jugo-fresa", nombreProducto: "Jugo de Fresa Natural", cantidad: 1, precioUnitPen: 14.5, subtotalPen: 14.5, estacionCodigo: "BAR_BEBIDAS", estadoCocina: "LISTO", modificadores: [], notas: "", subcuenta: 1, pagado: false, createdAt: min45Ago, updatedAt: min15Ago },
      ],
    },
    // Portobello: Delivery DiDi Food pendiente en cocina
    {
      id: "cmd-pb-0005",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      codigo: "CMD-0005",
      canal: "DIDI_FOOD",
      estado: "EN_COCINA",
      mesaId: null,
      mozoId: null,
      mozoNombre: null,
      subtotalPen: 49.9,
      descuentoPen: 0,
      totalPen: 49.9,
      saldoPendientePen: 49.9,
      notas: "Tocar timbre dpto 302",
      fechaHora: min15Ago,
      updatedAt: min15Ago,
      detalles: [
        { id: "det-pb-11", empresaId: "emp-portobello", sucursalId: "suc-portobello-01", comandaId: "cmd-pb-0005", productoId: "suc-portobello-01-prod-pizza-portobello", nombreProducto: "Pizza Portobello Especial", cantidad: 1, precioUnitPen: 49.9, subtotalPen: 49.9, estacionCodigo: "PIZZERIA", estadoCocina: "PENDIENTE", modificadores: [], notas: "Con orégano aparte", subcuenta: 1, pagado: false, createdAt: min15Ago, updatedAt: min15Ago },
      ],
    },
    // Empresa 2 (Brasas del Norte): datos completamente aislados
    {
      id: "cmd-bn-0001",
      empresaId: "emp-brasas-norte",
      sucursalId: "suc-bn-01",
      codigo: "CMD-0001",
      canal: "SALON",
      estado: "PAGADA",
      mesaId: "suc-bn-01-m01",
      mozoId: "usr-bn-mozo",
      mozoNombre: "Elena Cruz (Mozo Brasas)",
      subtotalPen: 72.0,
      descuentoPen: 0,
      totalPen: 72.0,
      saldoPendientePen: 0,
      notas: "Pedido familiar Brasas del Norte",
      fechaHora: min90Ago,
      updatedAt: min45Ago,
      detalles: [
        { id: "det-bn-1", empresaId: "emp-brasas-norte", sucursalId: "suc-bn-01", comandaId: "cmd-bn-0001", productoId: "suc-bn-01-prod-pollo-entero", nombreProducto: "Combo 1 Pollo Norteño Familiar", cantidad: 1, precioUnitPen: 72.0, subtotalPen: 72.0, estacionCodigo: "BRASA_PARRILLA", estadoCocina: "LISTO", modificadores: [], notas: "", subcuenta: 1, pagado: true, createdAt: min90Ago, updatedAt: min45Ago },
      ],
    },
    {
      id: "cmd-bn-0002",
      empresaId: "emp-brasas-norte",
      sucursalId: "suc-bn-01",
      codigo: "CMD-0002",
      canal: "SALON",
      estado: "EN_COCINA",
      mesaId: bnM03.id,
      mozoId: "usr-bn-mozo",
      mozoNombre: "Elena Cruz (Mozo Brasas)",
      subtotalPen: 52.0,
      descuentoPen: 0,
      totalPen: 52.0,
      saldoPendientePen: 52.0,
      notas: "Mesa 3 Los Olivos",
      fechaHora: min15Ago,
      updatedAt: min15Ago,
      detalles: [
        { id: "det-bn-2", empresaId: "emp-brasas-norte", sucursalId: "suc-bn-01", comandaId: "cmd-bn-0002", productoId: "suc-bn-01-prod-anticuchos", nombreProducto: "Anticuchos Norteños (3 palitos)", cantidad: 1, precioUnitPen: 36.0, subtotalPen: 36.0, estacionCodigo: "BRASA_PARRILLA", estadoCocina: "PENDIENTE", modificadores: [], notas: "", subcuenta: 1, pagado: false, createdAt: min15Ago, updatedAt: min15Ago },
        { id: "det-bn-3", empresaId: "emp-brasas-norte", sucursalId: "suc-bn-01", comandaId: "cmd-bn-0002", productoId: "suc-bn-01-prod-chicha", nombreProducto: "Jarra Chicha Morada 1L", cantidad: 1, precioUnitPen: 16.0, subtotalPen: 16.0, estacionCodigo: "BAR_BEBIDAS", estadoCocina: "PENDIENTE", modificadores: [], notas: "", subcuenta: 1, pagado: false, createdAt: min15Ago, updatedAt: min15Ago },
      ],
    },
  ];

  const entregasDelivery: EntregaDelivery[] = [
    {
      id: "ent-pb-0002",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      comandaId: "cmd-pb-0002",
      plataforma: "RAPPI",
      direccion: "Av. Arequipa 1420, Santa Beatriz",
      clienteNombre: "Andrea Torres",
      clienteTelefono: "998112233",
      referenciaExterna: "RAPPI-90421",
      repartidorId: "usr-pb-repartidor",
      repartidorNombre: "Mateo Silva (Repartidor)",
      estadoEntrega: "ENTREGADO",
      actualizadoAt: min45Ago,
    },
    {
      id: "ent-pb-0005",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      comandaId: "cmd-pb-0005",
      plataforma: "DIDI_FOOD",
      direccion: "Jr. Manuel Segura 450, Lince",
      clienteNombre: "Luis Fernández",
      clienteTelefono: "945889900",
      referenciaExterna: "DIDI-4410",
      repartidorId: null,
      repartidorNombre: null,
      estadoEntrega: "PENDIENTE",
      actualizadoAt: min15Ago,
    },
  ];

  const turnosCaja: TurnoCaja[] = [
    {
      id: turnoPbId,
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      cajeroId: "usr-pb-cajero",
      cajeroNombre: "Diego Quispe (Cajero)",
      estado: "ABIERTA",
      apertura: min90Ago,
      cierre: null,
      montoInicialPen: 350.0,
      totalEfectivoPen: 0,
      totalTarjetaPen: 90.5,
      totalYapePen: 100.0,
      totalPlinPen: 0,
      montoEsperadoEfectivoPen: 350.0,
      montoCierreDeclaradoPen: null,
      diferenciaPen: null,
      observaciones: "Turno operativo diario Santa Beatriz",
    },
    {
      id: turnoBnId,
      empresaId: "emp-brasas-norte",
      sucursalId: "suc-bn-01",
      cajeroId: "usr-bn-cajero",
      cajeroNombre: "Pedro Huamán (Cajero Brasas)",
      estado: "ABIERTA",
      apertura: min90Ago,
      cierre: null,
      montoInicialPen: 250.0,
      totalEfectivoPen: 72.0,
      totalTarjetaPen: 0,
      totalYapePen: 0,
      totalPlinPen: 0,
      montoEsperadoEfectivoPen: 322.0,
      montoCierreDeclaradoPen: null,
      diferenciaPen: null,
      observaciones: "Turno operativo Los Olivos",
    },
  ];

  const pagos: Pago[] = [
    {
      id: "pago-pb-1",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      comandaId: "cmd-pb-0001",
      turnoCajaId: turnoPbId,
      cajeroNombre: "Diego Quispe (Cajero)",
      metodo: "YAPE",
      montoPen: 100.0,
      subcuenta: 1,
      detalleIds: ["det-pb-1", "det-pb-2", "det-pb-3"],
      fechaPago: min45Ago,
    },
    {
      id: "pago-pb-2",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      comandaId: "cmd-pb-0002",
      turnoCajaId: turnoPbId,
      cajeroNombre: "Diego Quispe (Cajero)",
      metodo: "TARJETA",
      montoPen: 90.5,
      subcuenta: 1,
      detalleIds: ["det-pb-4"],
      fechaPago: min45Ago,
    },
    {
      id: "pago-bn-1",
      empresaId: "emp-brasas-norte",
      sucursalId: "suc-bn-01",
      comandaId: "cmd-bn-0001",
      turnoCajaId: turnoBnId,
      cajeroNombre: "Pedro Huamán (Cajero Brasas)",
      metodo: "EFECTIVO",
      montoPen: 72.0,
      subcuenta: 1,
      detalleIds: ["det-bn-1"],
      fechaPago: min45Ago,
    },
  ];

  const comprobantes: ComprobanteElectronico[] = [
    {
      id: "comp-pb-1",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      comandaId: "cmd-pb-0001",
      pagoId: "pago-pb-1",
      tipo: "BOLETA",
      serieNumero: "B001-000001",
      rucEmisor: "POR_COMPLETAR",
      razonSocialEmisor: "POR_COMPLETAR",
      clienteDocTipo: "DNI",
      clienteDocNumero: "45891234",
      clienteRazonSocial: "Cliente Salón",
      opGravadaPen: 84.75,
      igvPen: 15.25,
      totalPen: 100.0,
      estadoSunat: "PENDIENTE_CONFIG_SUNAT",
      emitidoAt: min45Ago,
    },
    {
      id: "comp-bn-1",
      empresaId: "emp-brasas-norte",
      sucursalId: "suc-bn-01",
      comandaId: "cmd-bn-0001",
      pagoId: "pago-bn-1",
      tipo: "BOLETA",
      serieNumero: "B001-000001",
      rucEmisor: "20601234567",
      razonSocialEmisor: "BRASAS DEL NORTE SAC (DEMO)",
      clienteDocTipo: "DNI",
      clienteDocNumero: "71234567",
      clienteRazonSocial: "Cliente Los Olivos",
      opGravadaPen: 61.02,
      igvPen: 10.98,
      totalPen: 72.0,
      estadoSunat: "EMITIDO_SIMULADO",
      emitidoAt: min45Ago,
    },
  ];

  const movimientosStock: MovimientoStock[] = [
    {
      id: "mov-pb-1",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      insumoId: "suc-portobello-01-ins-costillas",
      tipo: "SALIDA_VENTA",
      cantidad: 1,
      stockAnterior: 6,
      stockPosterior: 5,
      costoTotalPen: 18.0,
      referencia: "TURNO-PREVIO",
      motivo: "Descuento por porcionado — alerta de stock mínimo activa (5 <= 6)",
      usuarioNombre: "Sistema",
      createdAt: min45Ago,
    },
  ];

  const ordenesCompra: OrdenCompra[] = [];

  const auditLogs: AuditLog[] = [
    {
      id: "audit-pb-1",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      usuarioId: "usr-pb-cajero",
      usuarioNombre: "Diego Quispe (Cajero)",
      rol: "CAJERO",
      accion: "APERTURA_CAJA",
      entidad: "TurnoCaja",
      entidadId: turnoPbId,
      motivo: "Apertura de turno operativo diario Santa Beatriz",
      detalle: "Fondo inicial: S/ 350.00",
      timestamp: min90Ago,
    },
    {
      id: "audit-pb-2",
      empresaId: "emp-portobello",
      sucursalId: "suc-portobello-01",
      usuarioId: "usr-pb-cajero",
      usuarioNombre: "Diego Quispe (Cajero)",
      rol: "CAJERO",
      accion: "PAGO_REGISTRADO",
      entidad: "Pago",
      entidadId: "pago-pb-1",
      motivo: "Cobro completo CMD-0001 con Yape (B001-000001)",
      detalle: "Monto: S/ 100.00",
      timestamp: min45Ago,
    },
    {
      id: "audit-bn-1",
      empresaId: "emp-brasas-norte",
      sucursalId: "suc-bn-01",
      usuarioId: "usr-bn-cajero",
      usuarioNombre: "Pedro Huamán (Cajero Brasas)",
      rol: "CAJERO",
      accion: "APERTURA_CAJA",
      entidad: "TurnoCaja",
      entidadId: turnoBnId,
      motivo: "Apertura de turno Los Olivos",
      detalle: "Fondo inicial: S/ 250.00",
      timestamp: min90Ago,
    },
  ];

  return {
    version: 1,
    empresas,
    sucursales,
    estaciones,
    usuarios,
    mesas: [...mesasPb, ...mesasBn],
    categorias: [...catPb.categorias, ...catBn.categorias],
    productos: [...catPb.productos, ...catBn.productos],
    insumos: [...catPb.insumos, ...catBn.insumos],
    recetas: [...catPb.recetas, ...catBn.recetas],
    movimientosStock,
    ordenesCompra,
    comandas,
    entregasDelivery,
    turnosCaja,
    pagos,
    comprobantes,
    auditLogs,
  };
}
