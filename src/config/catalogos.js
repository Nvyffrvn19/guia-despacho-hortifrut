// AQUÍ SE AJUSTAN LOS DATOS DE LA EMPRESA. Es el único archivo que hay que tocar
// para agregar embalajes, plantas o cambiar el rango de temperatura.

export const EMPRESA = {
  nombre: 'HORTIFRUT CHILE S.A.',
  departamento: 'Departamento de Operaciones',
  titulo: 'PLANILLA EMBARQUE Y TEMPERATURA',
  codigo: 'R-OPE-10',
  version: '01',
};

export const EMBALAJES = ['Pinta', '12x18', '08x18'];

export const PLANTA = 'GORBEA'; // Planta Origen y Planta HF son siempre la misma

// Restricción: con una temperatura fuera de este rango no se puede generar el PDF.
export const TEMPERATURA = { min: -0.5, max: 0.5 };

export const PALLETS_POR_DEFECTO = 20;
export const MAX_PALLETS = 26; // filas que tiene la planilla en papel

export const TIPOS_TRASLADO = ['Exportación', 'Interplanta', 'Traslado entre Centros'];
export const ATMOSFERAS = ['Atmósfera Controlada', 'Atmósfera Modificada'];

export const CAMPOS_EMBARQUE = [
  { id: 'plantaOrigen', label: 'Planta Origen', fijo: PLANTA },
  { id: 'booking', label: 'N° Booking' },
  { id: 'nave', label: 'Nombre Nave' },
  { id: 'puertoEmbarque', label: 'Puerto Embarque' },
  { id: 'puertoDestino', label: 'Puerto Destino' },
  { id: 'consignatario', label: 'Consignatario' },
  { id: 'agenteAduana', label: 'Agente Aduana' },
  { id: 'agenteEmbarcador', label: 'Agente Embarcador' },
  { id: 'termografo1', label: 'N° Termógrafo' },
  { id: 'folioAsociado1', label: 'Folio asociado' },
  { id: 'termografo2', label: 'N° Termógrafo (2)', impreso: 'N° Termógrafo' },
  { id: 'folioAsociado2', label: 'Folio asociado (2)', impreso: 'Folio asociado' },
];

export const CAMPOS_DESPACHO = [
  { id: 'ordenPedido', label: 'N° Orden de Pedido', mayusculas: true },
  { id: 'patenteCamion', label: 'Patente Camión', mayusculas: true },
  { id: 'patenteChasis', label: 'Patente Chasis', mayusculas: true },
  { id: 'contenedor', label: 'N° Contenedor', mayusculas: true },
  { id: 'sello', label: 'N° Sello', mayusculas: true },
  { id: 'usdaSag', label: 'USDA/SAG' },
  { id: 'naviera', label: 'Naviera' },
  { id: 'plantaHF', label: 'Planta HF', fijo: PLANTA },
  { id: 'empresaTransporte', label: 'Empresa Tte.' },
  { id: 'chofer', label: 'Nombre Chofer' },
  { id: 'rutChofer', label: 'RUT Chofer', formato: 'rut' },
  { id: 'telefonoChofer', label: 'Teléfono Chofer', tipo: 'tel' },
];
