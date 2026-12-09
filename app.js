/* Centro de Control · Importaciones Yesica — lógica */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getFirestore, collection, addDoc, doc, updateDoc, deleteDoc, onSnapshot, getDoc, setDoc, deleteField, query, where, getDocs }
  from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL }
  from "https://www.gstatic.com/firebasejs/10.8.1/firebase-storage.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut, updatePassword, GoogleAuthProvider, signInWithPopup, signInWithRedirect }
  from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyAg4xJoxrfGahtrZeOpnfhCPe0zqNjkGxk",
  authDomain: "sistema-yesica.firebaseapp.com",
  projectId: "sistema-yesica",
  storageBucket: "sistema-yesica.firebasestorage.app",
  messagingSenderId: "108033864871",
  appId: "1:108033864871:web:ce001ff12edb9f44e51782"
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app), storage = getStorage(app), auth = getAuth(app);
// Segunda conexión, solo para que un admin cree cuentas sin cerrar su propia sesión
let auth2 = null;
const authCrear = () => auth2 || (auth2 = getAuth(initializeApp(firebaseConfig, "crear-cuentas")));

/* ════════ EQUIPO ════════ */
const EQUIPO = {
  alfre:  { nombre:"Alfredo", admin:true  },
  yesica: { nombre:"Yesica",  admin:true  },
  cesar:  { nombre:"César",   admin:false },
  carlos: { nombre:"Carlos",  admin:false },
  nehe:   { nombre:"Nehemías",admin:false },
  evelyn: { nombre:"Evelyn",  admin:false },
  leslie: { nombre:"Leslie",  admin:false },
  fer:    { nombre:"Fer",     admin:false },
};
// Correos de Google autorizados, guardados cifrados (SHA-256) para no publicar los correos.
// Para agregar a alguien nuevo: Equipo → Personas → "Correo de Google".
const ACCESOS = {
  '4b0063b2ecb9095e1949242b08776bb811828d9a49e96869f9a78e3604a0d444': 'alfre',
  '86ecaa8ab94d811758947a6f785ae4f24c67b228464c17d0c0de4a7ea8542b0a': 'yesica',
  '21bcc67fce7e517c7c3b3d58d1d6743191e8de969a51772789b9638539d4bbe9': 'cesar',
  '8cef5fc25c295f20273700e133e1ed5be079f01b8adf722736f67f15994115de': 'carlos',
  '396cf02e11d16847aedc963f7a5297fb428c39c6e5debf2f88080071524510f1': 'nehe',
  '51a6b374ef6eed66aa9b1108044c50ea626a408ee92591a44b7b79778c083d77': 'evelyn',
  'ef94532a71d448a32f62b004c3c2733866e4406e16302fdf9304549b8934409e': 'leslie',
  '88bd8ca16dbd84e7434de833fbeb8c905d7319b4430f1512b783f43ac5376b88': 'fer',
};
async function hashCorreo(e){
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(e||'').trim().toLowerCase()));
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
let accesosMap = {};   // usuario → true si tiene correo de Google (lo ve el admin)
const AREAS = [
  { k:"ventas",    n:"Ventas y clientes",   ic:"ventas" },
  { k:"marketing", n:"Marketing",           ic:"marketing" },
  { k:"compras",   n:"Compras y subastas",  ic:"compras" },
  { k:"finanzas",  n:"Finanzas y pagos",    ic:"finanzas" },
  { k:"naviera",   n:"Naviera y logística", ic:"naviera" },
  { k:"aduana",    n:"Aduana y llegada",    ic:"aduana" },
  { k:"legal",     n:"Legal y compraventa", ic:"legal" },
  { k:"direccion", n:"Dirección y precios", ic:"direccion" },
];
const areaN = k => (AREAS.find(a=>a.k===k)||{n:k}).n;
const areaI = (k, s=16) => ico(((AREAS.find(a=>a.k===k)||{}).ic)||'ok', s);
const fch = ms => { if(!ms) return ""; const d=new Date(ms); const hoy=new Date();
  const o = d.getFullYear()===hoy.getFullYear() ? {day:'numeric',month:'short'} : {day:'numeric',month:'short',year:'2-digit'};
  return d.toLocaleDateString('es-SV', o).replace('.',''); };

/* ════════ PROCESOS ════════ */
const FASES_ENC = ["1 · Inicio de proceso", "2 · Adquisición y pago inicial", "3 · Llegada y compraventa"];
const T_ENC = [   // respaldo: el proceso real viene del editor (config/proceso)
  {"k": "e01", "f": 0, "a": "ventas", "t": "Ingresar datos del cliente y vehículo deseado", "d": "Nombre, foto de DUI, carro deseado, millaje, golpe y presupuesto inicial", "foto": true, "personas": ["yesica", "leslie", "alfre"]},
  {"k": "e02", "f": 0, "a": "finanzas", "t": "Confirmar pago de $100", "d": "Anexar comprobante. Se abona al total de la venta", "pago": true, "foto": true, "hito": true},
  {"k": "e03", "f": 0, "a": "finanzas", "t": "Facturar los $100 de inicio"},
  {"k": "e04", "f": 0, "a": "ventas", "t": "Crear grupo de WhatsApp"},
  {"k": "e05", "f": 0, "a": "marketing", "t": "Enviar opciones al cliente", "d": "De lunes a viernes hasta que se le gane una", "multi": true, "repetible": true, "hasta": "e06", "personas": ["cesar"]},
  {"k": "e06", "f": 1, "a": "compras", "t": "Se ganó el vehículo en subasta", "personas": ["alfre", "yesica"], "hito": true},
  {"k": "e07", "f": 1, "a": "direccion", "t": "Registrar vehículo en sistema", "d": "Vehículo, costo y precio de venta", "personas": ["alfre", "yesica", "leslie"], "c": "log"},
  {"k": "e08", "f": 1, "a": "compras", "t": "Pagar la subasta (Copart / IAA)", "d": "Evitar storage. Adjuntar comprobante del pago", "foto": true},
  {"k": "e11", "f": 1, "a": "finanzas", "t": "Confirmar primer abono", "d": "Con comprobante en foto, o confirmar recibido si es efectivo", "pago": true, "foto": true},
  {"k": "e12", "f": 1, "a": "finanzas", "t": "Facturar el primer abono"},
  {"k": "e13", "f": 1, "a": "legal", "t": "Crear promesa de venta"},
  {"k": "e09", "f": 1, "a": "naviera", "t": "Asignar a naviera"},
  {"k": "e10", "f": 1, "a": "naviera", "t": "Brindar estatus al cliente", "d": "Constante, una vez por semana hasta que venga", "repetible": true, "hasta": "e14"},
  {"k": "e14", "f": 2, "a": "aduana", "t": "Marcar llegada del vehículo al país", "hito": true},
  {"k": "e24", "f": 2, "a": "ventas", "t": "Avisar al cliente que su vehículo llegó al país", "d": "Mensaje al cliente apenas arriba, con los siguientes pasos y lo que falta pagar"},
  {"k": "e16", "f": 2, "a": "finanzas", "t": "Pagar a la naviera", "d": "Adjuntar comprobante del pago", "foto": true},
  {"k": "e17", "f": 2, "a": "aduana", "t": "Cancelar impuestos de aduana", "d": "Adjuntar comprobante / DUCA", "foto": true},
  {"k": "e21", "f": 2, "a": "aduana", "t": "Liberación del vehículo", "hito": true},
  {"k": "e18", "f": 2, "a": "aduana", "t": "Revisión mecánica", "d": "Subir fotos del estado del vehículo", "foto": true},
  {"k": "e19", "f": 2, "a": "finanzas", "t": "Cliente cancela el restante", "d": "Siempre con comprobante", "pago": true, "foto": true},
  {"k": "e20", "f": 2, "a": "finanzas", "t": "Facturar el monto pagado"},
  {"k": "e22", "f": 2, "a": "legal", "t": "Crear compraventa y firmar contrato", "d": "Adjuntar foto del contrato firmado por ambas partes", "foto": true},
  {"k": "e25", "f": 2, "a": "ventas", "t": "Entregar el vehículo al cliente", "d": "Coordinar la entrega y dejar constancia con foto", "foto": true},
  {"k": "e15", "f": 2, "a": "marketing", "t": "Publicar la entrega del carro", "d": "Foto o video de la entrega, cada quien en su canal", "multi": true, "opc": true},
  {"k": "e23", "f": 2, "a": "legal", "t": "Hacer prórroga de compraventa", "opc": true}
];
const FASES_STK = ["1 · Coste", "2 · Compra y envío", "3 · Precio y venta", "4 · Aduana", "5 · Pago final y entrega"];
const T_STK = [   // respaldo: el proceso real viene del editor (config/proceso)
  {"k": "s01", "f": 0, "a": "direccion", "t": "Registrar coste e introducción del vehículo", "hito": true, "c": "log"},
  {"k": "s03", "f": 1, "a": "compras", "t": "Pagar la subasta (Copart / IAA)", "d": "Evitar storage. Adjuntar comprobante del pago", "foto": true},
  {"k": "s04", "f": 1, "a": "naviera", "t": "Asignar a naviera"},
  {"k": "s05", "f": 2, "a": "direccion", "t": "Definir precio a cliente", "d": "Podría darse en menos"},
  {"k": "s02", "f": 2, "a": "marketing", "t": "Publicidad del vehículo", "d": "Cada quien en su canal (Facebook, grupo de WhatsApp, etc.)", "multi": true, "personas": ["nehe", "leslie", "alfre"]},
  {"k": "s06", "f": 2, "a": "ventas", "t": "Venta o asignación a cliente"},
  {"k": "s07", "f": 2, "a": "finanzas", "t": "Pago de pre-reserva / reserva (primer abono)", "d": "Con comprobante, o confirmar recibido si es efectivo", "pago": true, "foto": true},
  {"k": "s08", "f": 2, "a": "finanzas", "t": "Facturar el abono recibido"},
  {"k": "s09", "f": 2, "a": "legal", "t": "Crear promesa de venta"},
  {"k": "s10", "f": 2, "a": "naviera", "t": "Brindar estatus al cliente", "d": "Una vez por semana hasta que llegue", "repetible": true, "hasta": "s11", "c": "venta"},
  {"k": "s11", "f": 3, "a": "aduana", "t": "Marcar llegada del vehículo al país", "hito": true},
  {"k": "nmw6nog5q", "f": 3, "a": "finanzas", "t": "Pagar a la naviera", "d": "Adjuntar comprobante del pago", "foto": true, "c": "log"},
  {"k": "s12", "f": 3, "a": "aduana", "t": "Cancelar impuestos de aduana", "d": "Adjuntar comprobante / DUCA", "foto": true},
  {"k": "s14", "f": 3, "a": "aduana", "t": "Liberación del vehículo", "hito": true},
  {"k": "s13", "f": 3, "a": "aduana", "t": "Revisión mecánica", "d": "Subir fotos del estado del vehículo", "foto": true},
  {"k": "s19", "f": 4, "a": "ventas", "t": "Avisar al cliente que su vehículo llegó al país", "d": "Mensaje al cliente apenas arriba, con lo que falta pagar"},
  {"k": "s16", "f": 4, "a": "finanzas", "t": "Cliente cancela el restante", "d": "Adjuntar comprobante del pago final", "pago": true, "foto": true},
  {"k": "s15", "f": 4, "a": "finanzas", "t": "Facturar el monto pagado"},
  {"k": "s17", "f": 4, "a": "legal", "t": "Crear compraventa y firmar contrato", "d": "Adjuntar foto del contrato firmado", "foto": true},
  {"k": "s20", "f": 4, "a": "ventas", "t": "Entregar el vehículo al cliente", "d": "Coordinar la entrega y dejar constancia con foto", "foto": true},
  {"k": "s18", "f": 4, "a": "legal", "t": "Hacer prórroga de compraventa", "opc": true}
];
const defT = v => v.tipoProceso === "Encargo" ? T_ENC : T_STK.filter(t=> !t.rep || v.reparar);   // las de reparación solo si el carro se repara
const defF   = v => v.tipoProceso === "Encargo" ? FASES_ENC : FASES_STK;

/* Las tareas vienen del tablero ("Tareas del proceso Yesica") a través de proceso.json.
   Si no se puede leer, se queda con la lista de arriba (o la última que se guardó en el teléfono). */
let procRaw = null, procesoInfo = null, procBorr = null, procSucio = false, procTipo = 'Encargo', procAbierta = null;
/* Proceso versión 3: logística y venta avanzan en paralelo (carriles), con puntos de control.
   Conserva personas y tareas propias; solo reordena, corrige nombres y marca carriles/puntos de control. */
const PROC_V = 5;
function ajustarProcesoV2(p){
  const q = JSON.parse(JSON.stringify(p));
  const plan = {
    Encargo:{ orden:[['e01',0],['e02',0],['e03',0],['e04',0],['e05',0],
        ['e06',1],['e07',1],['e08',1],['e11',1],['e12',1],['e13',1],['e09',1],['e10',1],
        ['e14',2],['e24',2],['e16',2],['e17',2],['e21',2],['e18',2],['e19',2],['e20',2],['e22',2],['e25',2],['e15',2],['e23',2]],
      cambios:{ e02:{ hito:true }, e06:{ hito:true }, e07:{ c:'log' }, e14:{ hito:true }, e21:{ hito:true },
        e15:{ t:"Publicar la entrega del carro", d:"Foto o video de la entrega, cada quien en su canal", opc:true } } },
    Stock:{ fases:["Coste","Compra y envío","Precio y venta","Aduana","Pago final y entrega"],
      orden:[['s01',0],['s03',1],['s04',1],
        ['s05',2],['s02',2],['s06',2],['s07',2],['s08',2],['s09',2],['s10',2],
        ['s11',3],['nmw6nog5q',3],['s12',3],['s14',3],['s13',3],
        ['s19',4],['s16',4],['s15',4],['s17',4],['s20',4],['s18',4]],
      cambios:{ s01:{ hito:true, c:'log' }, s03:{ t:"Pagar la subasta (Copart / IAA)" }, s04:{ t:"Asignar a naviera" },
        s10:{ t:"Brindar estatus al cliente", d:"Una vez por semana hasta que llegue", opc:false, c:'venta' },
        s11:{ t:"Marcar llegada del vehículo al país", hito:true },
        nmw6nog5q:{ t:"Pagar a la naviera", a:"finanzas", d:"Adjuntar comprobante del pago", foto:true, c:'log' },
        s12:{ t:"Cancelar impuestos de aduana" }, s14:{ hito:true }, s09:{ t:"Crear promesa de venta" },
        s19:{ t:"Avisar al cliente que su vehículo llegó al país", d:"Mensaje al cliente apenas arriba, con lo que falta pagar", opc:false },
        s16:{ t:"Cliente cancela el restante" }, s15:{ t:"Facturar el monto pagado" },
        s17:{ t:"Crear compraventa y firmar contrato" }, s18:{ t:"Hacer prórroga de compraventa" } } }
  };
  for(const tipo of ['Encargo','Stock']){
    const pl = plan[tipo], ts = q.tareas?.[tipo]; if(!Array.isArray(ts)) continue;
    const by = new Map(ts.map(t=>[t.k,t])), out = [];
    pl.orden.forEach(([k,f])=>{ const t = by.get(k); if(!t) return; t.f = f; Object.assign(t, pl.cambios[k]||{}); if(t.opc===false) delete t.opc; out.push(t); by.delete(k); });
    by.forEach(t=>{ let i = -1; out.forEach((x,j)=>{ if(x.f<=t.f) i = j; }); out.splice(i+1, 0, t); });   // tareas propias: al final de su etapa
    q.tareas[tipo] = out;
    if(pl.fases){ q.fases = q.fases || {}; q.fases[tipo] = pl.fases; }
  }
  // v4: reparación (solo para carros de stock que no se vendieron en camino y se mandan a reparar)
  const S = q.tareas?.Stock;
  if(Array.isArray(S) && !S.some(t=>t.k==='r01')){
    const rep = [
      { k:'r01', f:3, a:'direccion', c:'log', rep:true, t:"Llevar el carro al taller", d:"Anotar qué se le va a reparar" },
      { k:'r02', f:3, a:'finanzas', c:'log', rep:true, t:"Pagar reparación y repuestos", d:"Adjuntar factura o comprobante. Se suma al costo real", foto:true, gasto:true },
      { k:'r03', f:3, a:'direccion', c:'log', rep:true, hito:true, t:"Reparación terminada", d:"Subir fotos de cómo quedó", foto:true },
      { k:'r04', f:3, a:'direccion', c:'log', rep:true, t:"Revisar el precio ya reparado" },
      { k:'r05', f:3, a:'marketing', c:'log', rep:true, t:"Publicar con fotos reales", d:"Ya reparado, cada quien en su canal" }
    ];
    let i = S.findIndex(t=>t.k==='s13'); if(i<0){ i = -1; S.forEach((x,j)=>{ if(x.f<=3) i = j; }); }
    S.splice(i+1, 0, ...rep);
  }
  // v5: el abono del 50% pasa a llamarse "primer abono" (solo si nadie le cambió el nombre)
  const REN5 = { e11:["Confirmar pago del 50% de enganche","Confirmar primer abono"], e12:["Facturar el abono del 50%","Facturar el primer abono"], s07:["Pago de pre-reserva / reserva (≥50%)","Pago de pre-reserva / reserva (primer abono)"] };
  Object.values(q.tareas||{}).forEach(L=> Array.isArray(L) && L.forEach(t=>{ const r = REN5[t.k]; if(r && t.t===r[0]) t.t = r[1]; }));
  q.version = PROC_V;
  return q;
}
function aplicarProceso(p){
  try{
    if(p?.tareas && (p.version||0) < PROC_V) p = ajustarProcesoV2(p);
    const E = p?.tareas?.Encargo, S = p?.tareas?.Stock;
    if(!Array.isArray(E) || !E.length || !Array.isArray(S) || !S.length) return false;
    procRaw = { Encargo:E, Stock:S };   // con las archivadas, para el editor
    T_ENC.splice(0, T_ENC.length, ...E.filter(t=>!t.archivada));
    T_STK.splice(0, T_STK.length, ...S.filter(t=>!t.archivada));
    const fe = p.fases?.Encargo, fs = p.fases?.Stock;
    if(Array.isArray(fe) && fe.length) FASES_ENC.splice(0, FASES_ENC.length, ...fe.map((n,i)=>`${i+1} · ${n}`));
    if(Array.isArray(fs) && fs.length) FASES_STK.splice(0, FASES_STK.length, ...fs.map((n,i)=>`${i+1} · ${n}`));
    [...T_ENC, ...T_STK].forEach(t=>{ if(t.repetible) delete t.multi; });
    procesoInfo = { actualizado:p.actualizado, fuente:p.fuente, por:p.por };
    return true;
  }catch(e){ return false; }
}
try{ const g = JSON.parse(localStorage.getItem('proceso-yesica')||'null'); if(g) aplicarProceso(g); }catch(e){}
fetch('proceso.json?'+Date.now(), {cache:'no-store'}).then(r=> r.ok ? r.json() : null).then(p=>{
  if(!p || procesoInfo?.fuente==='control' || !aplicarProceso(p)) return;
  try{ localStorage.setItem('proceso-yesica', JSON.stringify(p)); }catch(e){}
  if(typeof pintarTodo==='function' && yo){ pintarTodo(); if(abiertoId) abrirDetalle(abiertoId); }
}).catch(()=>{});

/* ════════ ESTADO ════════ */
let yo = null, usersData = {}, autos = [], filtro = "todos", tipoNuevo = "Encargo", suscrito = false, abiertoId = null, editando = false;

const esc = s => String(s??"").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => "$" + Number(n||0).toLocaleString('en-US',{maximumFractionDigits:0});

/* ═══ Iconos de línea ═══ */
const ICO = {
  flota:    '<path d="M4.5 16.5v1.8a.9.9 0 0 1-.9.9h-.7a.9.9 0 0 1-.9-.9V13c0-.5.1-.9.3-1.3l1.5-3A2 2 0 0 1 5.6 7.6h8.8c.6 0 1.2.3 1.6.8l2 2.4 2.4.6c.8.2 1.4.9 1.4 1.8v3a.9.9 0 0 1-.9.9h-.7a.9.9 0 0 1-.9-.9"/><path d="M2.6 13.6h18.8M8.4 7.8l.6 5.6"/><circle cx="7" cy="16.4" r="1.9"/><circle cx="17" cy="16.4" r="1.9"/>',
  tareas:   '<rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><path d="M8.5 12l2.4 2.4L15.5 9.6"/>',
  nueva:    '<path d="M12 5.5v13M5.5 12h13"/>',
  finanzas: '<path d="M4 19.5V10M10 19.5V5M16 19.5v-6.5M21.5 19.5h-19"/>',
  archivo:  '<path d="M4 8.5h16M6 8.5V6.5a2 2 0 0 1 2-2h2.4l1.6 2H18a2 2 0 0 1 2 2v2M4.5 8.5v9a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-9"/>',
  equipo:   '<circle cx="9" cy="8" r="3"/><path d="M3.5 19.5v-.6A4.9 4.9 0 0 1 8.4 14h1.2a4.9 4.9 0 0 1 4.9 4.9v.6M16 5.6a3 3 0 0 1 0 5.8M17.6 14.4a4 4 0 0 1 2.9 3.8v1.3"/>',
  ventas:   '<path d="M5.5 4.5h3l1.5 4-2 1.4a12 12 0 0 0 5.6 5.6l1.4-2 4 1.5v3a1.5 1.5 0 0 1-1.7 1.5A16 16 0 0 1 4 6.2 1.5 1.5 0 0 1 5.5 4.5z"/>',
  marketing:'<path d="M3.5 10v4a1 1 0 0 0 1 1H7l5 3.5V5.5L7 9H4.5a1 1 0 0 0-1 1z"/><path d="M16 9a4 4 0 0 1 0 6"/>',
  compras:  '<path d="M3.5 6.5h17l-1.5 9a2 2 0 0 1-2 1.7H7a2 2 0 0 1-2-1.7l-1.5-9z"/><path d="M8.5 6.5V5a3.5 3.5 0 0 1 7 0v1.5"/>',
  naviera:  '<path d="M3 17.6c1.4.9 2.8.9 4.2 0s2.8-.9 4.2 0 2.8.9 4.2 0 2.8-.9 4.2 0"/><path d="M5.5 14.2V9.6L12 7.2l6.5 2.4v4.6"/><path d="M12 4.6v2.6"/>',
  aduana:   '<path d="M3.5 20.5h17M5.5 20.5V9.6L12 4.5l6.5 5.1v10.9"/><path d="M10 20.5V16h4v4.5"/>',
  legal:    '<path d="M12 4.5v15M7 8.5l-3 5.5h6zM17 8.5l-3 5.5h6zM5 8.5h14"/>',
  direccion:'<path d="M3.5 3.5v17h17"/><path d="M7.5 15.2l3.6-3.6 2.5 2.5 4.9-5.4"/>',
  campana:  '<path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4.4 2 5.5 2 5.5h-15s2-1.1 2-5.5z"/><path d="M10.2 18.5a2 2 0 0 0 3.6 0"/>',
  reloj:    '<circle cx="12" cy="12" r="8"/><path d="M12 7.6V12l3 1.8"/>',
  buscar:   '<circle cx="11" cy="11" r="6.5"/><path d="M15.8 15.8l4.2 4.2"/>',
  clip:     '<path d="M19.4 11.6l-7.5 7.5a4.2 4.2 0 1 1-5.9-5.9l7.9-7.9a2.8 2.8 0 0 1 4 4l-7.9 7.9a1.4 1.4 0 0 1-2-2l7.2-7.2"/>',
  editar:   '<path d="M16.5 4.8l2.7 2.7L8.4 18.3l-3.4.7.7-3.4z"/>',
  basura:   '<path d="M4.5 7h15M9.5 7V5.3h5V7M6.6 7l.9 12.2h9l.9-12.2"/>',
  cerrar:   '<path d="M6.6 6.6l10.8 10.8M17.4 6.6L6.6 17.4"/>',
  ok:       '<path d="M5 12.6l5 5 9-10"/>',
  mas:      '<path d="M12 6v12M6 12h12"/>',
  chat:     '<path d="M20 11.9a7.4 7.4 0 0 1-10.8 6.6L4 20l1.4-5A7.4 7.4 0 1 1 20 11.9z"/>',
  usuario:  '<circle cx="12" cy="8" r="3.4"/><path d="M4.6 20v-.8A5.2 5.2 0 0 1 9.8 14h4.4a5.2 5.2 0 0 1 5.2 5.2v.8"/>',
  caja:     '<path d="M3.6 7.6L12 3.5l8.4 4.1v8.8L12 20.5l-8.4-4.1z"/><path d="M3.6 7.6L12 11.7l8.4-4.1M12 11.7v8.8"/>',
  apreton:  '<path d="M8.5 10.5l2.5 2.5 1.5-1.5 3.5 3.5a1.8 1.8 0 1 1-2.5 2.5"/><path d="M12 6h4l4.5 4.5M11 6H7.5L3 10.5 6 13.5"/>',
  avion:    '<path d="M10.5 12.5L3 10l2-2 5.5 1.5L16 4a2 2 0 0 1 2.8 2.8L13.5 13 15 18.5l-2 2z"/>',
  alerta:   '<path d="M12 8.5v5M12 16.8v.1"/><circle cx="12" cy="12" r="8"/>',
  reloj2:   '<circle cx="12" cy="12" r="8"/><path d="M12 7.6V12l2.8 1.6"/>',
  robot:    '<rect x="4.5" y="8" width="15" height="11" rx="3"/><path d="M12 4.5V8M8.5 13v1.5M15.5 13v1.5"/><circle cx="12" cy="4" r="1.2"/>',
  foto:     '<rect x="3.5" y="6.5" width="17" height="13" rx="3"/><circle cx="12" cy="13" r="3.2"/><path d="M8.5 6.5l1.2-2h4.6l1.2 2"/>',
  candado:  '<rect x="5.5" y="10.5" width="13" height="9" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  hoy:      '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  mas3:     '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  subir:    '<path d="M7 14.5l5-5 5 5"/>',
  bajar:    '<path d="M7 9.5l5 5 5-5"/>',
  flecha:   '<path d="M5 12h13M13 7l5 5-5 5"/>',
  sol:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  luna:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  auto:'<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor" stroke="none"/>',
  salir:    '<path d="M14 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-2"/><path d="M18 12H9M15.5 9l3 3-3 3"/>',
};
function ico(n, s=18, w=1.6){
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;display:block">${ICO[n]||ICO.ok}</svg>`;
}

// Anillo de progreso estilo dashboard
function anillo(pct, size=120, grosor=9, etiqueta=""){
  pct = Math.max(0, Math.min(100, Math.round(pct)));
  const r = (size/2) - grosor - 2, circ = 2*Math.PI*r, off = circ - (pct/100)*circ;
  return `<div class="ring-wrap" style="width:${size}px;height:${size}px">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)">
      <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="rgba(var(--fg),.06)" stroke-width="${grosor}"/>
      <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--cyan)" stroke-width="${grosor}"
        stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${off}"
        style="transition:stroke-dashoffset .6s ease"/>
    </svg>
    <div class="ring-txt">
      <div class="ring-num" style="font-size:${Math.round(size*0.21)}px;text-shadow:0 0 18px rgba(34,226,226,.6)">${pct}%</div>
      ${etiqueta?`<div class="ring-lbl">${esc(etiqueta)}</div>`:""}
    </div>
  </div>`;
}

// Chispas al completar una tarea
function celebrar(){
  const cols = ["#ff2e88","#22e2e2","#34d399","#fbbf24"];
  for(let i=0;i<14;i++){
    const p = document.createElement('div');
    const size = 5 + Math.random()*5;
    p.style.cssText = `position:fixed;left:${45+Math.random()*10}%;top:52%;width:${size}px;height:${size}px;
      background:${cols[i%cols.length]};border-radius:${Math.random()>.5?'999px':'2px'};z-index:400;pointer-events:none;
      box-shadow:0 0 8px currentColor;color:${cols[i%cols.length]}`;
    document.body.appendChild(p);
    const ang = Math.random()*Math.PI*2, dist = 90 + Math.random()*130;
    p.animate([
      { transform:'translate(0,0) scale(1)', opacity:1 },
      { transform:`translate(${Math.cos(ang)*dist}px, ${Math.sin(ang)*dist - 40}px) scale(0)`, opacity:0 }
    ], { duration: 700 + Math.random()*400, easing:'cubic-bezier(.15,.7,.4,1)' })
     .onfinish = ()=> p.remove();
  }
}

function toast(msg, tipo="ok"){
  const col = tipo==="err" ? "var(--danger)" : tipo==="warn" ? "var(--warn)" : "var(--ok)";
  const d = document.createElement('div');
  d.className = "toast"; d.style.color = col; d.style.borderColor = col;
  d.innerText = msg;
  document.getElementById('toaster').appendChild(d);
  setTimeout(()=>{ d.style.opacity="0"; d.style.transition="opacity .3s"; setTimeout(()=>d.remove(),300); }, 3400);
}

/* ════════ PERMISOS ════════ */
const puede = area => !!yo && (yo.admin || (yo.areas||[]).includes(area));
const verFin = () => !!yo && (yo.admin || yo.verFin===true);      // costos, ganancias y panel financiero
const verCobros = () => !!yo && (yo.admin || yo.cobros===true || yo.verFin===true || (yo.areas||[]).includes('finanzas'));  // lo cobrado y lo que debe el cliente
const puedeCrear = () => !!yo && (yo.admin || yo.crear===true);   // agregar carros / clientes nuevos
function quienes(x){
  const n = typeof x==='object' ? resp(x).map(nombreU)
          : Object.keys(usersData).filter(u => (usersData[u].areas||[]).includes(x)).map(u=>usersData[u].nombre);
  return n.length ? n.join(", ") : "sin asignar";
}

/* ════════ LOGIN ════════ */
(function(){
  const s = document.getElementById('lgUser');
  Object.keys(EQUIPO).forEach(u=>{ const o=document.createElement('option'); o.value=u; o.innerText=EQUIPO[u].nombre; s.appendChild(o); });
})();

window.entrarGoogle = async function(){
  const m = document.getElementById('lgMsg'), b = document.getElementById('lgGoogle');
  m.innerText = ""; b.disabled = true;
  const prov = new GoogleAuthProvider(); prov.setCustomParameters({ prompt:'select_account' });
  try{ await signInWithPopup(auth, prov); }
  catch(e){
    if(['auth/popup-blocked','auth/operation-not-supported-in-this-environment','auth/web-storage-unsupported'].includes(e.code)){
      try{ await signInWithRedirect(auth, prov); return; }catch(e2){ m.innerText = "No se pudo abrir Google: "+(e2.code||e2.message); }
    } else if(e.code!=='auth/popup-closed-by-user' && e.code!=='auth/cancelled-popup-request'){
      m.innerText = e.code==='auth/unauthorized-domain' ? "Este sitio no está autorizado en Firebase." : "No se pudo entrar con Google: "+(e.code||e.message);
    }
  }
  b.disabled = false;
};
window.entrar = async function(){
  const u = document.getElementById('lgUser').value, p = document.getElementById('lgPass').value;
  const m = document.getElementById('lgMsg'), b = document.getElementById('lgBtn');
  m.innerText = "";
  if(!u){ m.innerText="Selecciona tu nombre."; return; }
  if(!p || p.length<6){ m.innerText="La contraseña debe tener mínimo 6 caracteres."; return; }
  b.disabled = true; b.innerText = "Entrando…";
  const mail = u + "@yesica.local";
  const explica = c => ({
    "auth/api-key-not-valid.-please-pass-a-valid-api-key.":"La clave de conexión no es válida. Revisa la configuración de Firebase.",
    "auth/api-key-not-valid":"La clave de conexión no es válida. Revisa la configuración de Firebase.",
    "auth/operation-not-allowed":"Falta activar “Correo electrónico/contraseña” en Firebase → Authentication → Sign-in method.",
    "auth/unauthorized-domain":"Este dominio no está autorizado. Agrégalo en Firebase → Authentication → Settings → Authorized domains.",
    "auth/network-request-failed":"📶 Sin conexión a internet. Revisa tu red e intenta de nuevo.",
    "auth/too-many-requests":"⏳ Demasiados intentos. Espera unos minutos e intenta otra vez.",
    "auth/wrong-password":"Contraseña incorrecta.",
    "auth/weak-password":"La contraseña es muy débil. Usa mínimo 6 caracteres.",
    "auth/email-already-in-use":"Esa no es tu contraseña. Intenta de nuevo.",
  })[c] || null;

  const fallar = e => { m.innerText = explica(e.code) || ("Error: "+(e.code||e.message)); b.disabled=false; b.innerText="Entrar"; };

  try{
    await signInWithEmailAndPassword(auth, mail, p);
  }catch(e){
    if(["auth/user-not-found","auth/invalid-credential","auth/invalid-login-credentials","auth/wrong-password"].includes(e.code)){
      m.innerText = "Contraseña incorrecta, o todavía no tienes cuenta. Si es tu primera vez, pídele a Alfredo o Yesica que te la creen.";
      b.disabled=false; b.innerText="Entrar"; return;
    }
    fallar(e); return;
  }
  b.disabled=false; b.innerText="Entrar";
};
window.salir = ()=> signOut(auth);

onAuthStateChanged(auth, async user=>{
  if(!user){
    yo=null; document.getElementById('login').classList.remove('hidden'); document.getElementById('app').classList.add('hidden'); return;
  }
  let u = null;
  if(/@yesica\.local$/.test(user.email||'')) u = user.email.replace("@yesica.local","");
  else {
    const h = await hashCorreo(user.email);
    u = ACCESOS[h] || null;
    if(!u){ try{ const a = await getDoc(doc(db,"accesos",h)); if(a.exists()) u = a.data().u; }catch(e){} }
    if(!u){ document.getElementById('lgMsg').innerText = `El correo ${user.email} no está autorizado. Pídele a Alfredo que lo agregue en Equipo.`; signOut(auth); return; }
  }
  if(!EQUIPO[u]){ document.getElementById('lgMsg').innerText="Cuenta no autorizada."; signOut(auth); return; }

  const r = doc(db,"usuarios",u);
  const s = await getDoc(r);
  if(!s.exists()){
    if(!EQUIPO[u].admin){ document.getElementById('lgMsg').innerText="Tu cuenta todavía no está habilitada. Pídele a un admin que te la active."; signOut(auth); return; }
    await setDoc(r,{ nombre:EQUIPO[u].nombre, admin:true, areas: [] });
  } else if(EQUIPO[u].admin && s.data().admin !== true){
    // Cuenta creada con una versión anterior donde aún no era admin: se repara sola.
    await updateDoc(r,{ admin:true });
  }

  onSnapshot(collection(db,"usuarios"), snap=>{
    usersData = {}; snap.forEach(d=> usersData[d.id]=d.data());
    if(!usersData[u]) return;
    yo = { usuario:u, ...usersData[u] };
    document.getElementById('login').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    document.getElementById('dMe').innerText = yo.nombre;
    document.getElementById('avatarYo').innerText = (yo.nombre||"?").charAt(0).toUpperCase();
    document.getElementById('dRol').innerText = yo.admin ? "Administrador" : ((yo.areas||[]).length + " áreas");
    document.getElementById('dRol').style.color = "var(--t3)";
    document.getElementById('tbUsers').classList.toggle('hidden', !yo.admin);
    document.getElementById('tbNuevo').classList.toggle('hidden', !puedeCrear());
    document.getElementById('tbFin').classList.toggle('hidden', !verFin());
    ajustarNav();
    document.body.classList.toggle('sin-fin', !verFin());
    if(!verFin() && !document.getElementById('pgFin').classList.contains('hidden')) ir('flota');
    if(!puedeCrear() && !document.getElementById('pgNuevo').classList.contains('hidden')) ir('flota');
    pintarUsers(); pintarTodo(); if(suscrito) suscribirFin();
    if(!window.__inicioHecho){ window.__inicioHecho = true; if(!/[?&](v|d)=/.test(location.search)) ir('hoy'); }
    if(yo.debeCambiar && !window.__cambiandoClave && /@yesica\.local$/.test(auth.currentUser?.email||'')) pedirCambioClave();
    if(yo.admin && !window.__sembrado){ window.__sembrado = true; sembrarAccesos(); }
    if(!suscrito){
      suscrito = true;
      onSnapshot(doc(db,"config","telegram"), s=>{
        const d = s.exists() ? s.data() : {};
        tgToken = d.token || "";
        cfgRemota.botName = d.bot || "";
        pintarCfgNotis();
      });
      onSnapshot(doc(db,"config","notificaciones"), s=>{
        cfgRemota = s.exists() ? s.data() : {};
        if(cfgRemota.minTareas){                       // el robot manda: sincronizamos los tiempos
          ncfg = { ...ncfg, minTareas:cfgRemota.minTareas, minClientes:cfgRemota.minClientes,
                   clientesOn:cfgRemota.clientesOn!==false, soloHorario:cfgRemota.soloHorario!==false,
                   hIni:cfgRemota.hIni??ncfg.hIni, hFin:cfgRemota.hFin??ncfg.hFin };
          guardarCfg();
        }
        pintarCfgNotis();
      });
      suscribirFin();
      // Tareas del proceso: las edita un admin en Equipo → Tareas del proceso
      onSnapshot(doc(db,"config","proceso"), s=>{
        if(!s.exists()) return;                       // todavía nadie guardó: se queda con proceso.json
        let p = s.data();
        if((p.version||0) < PROC_V){     // proceso viejo guardado: se reordena una sola vez
          p = ajustarProcesoV2(p);
          if(yo?.admin && !window.__migProc){ window.__migProc = true; setDoc(doc(db,"config","proceso"), { ...p, fuente:'control', actualizado:new Date().toISOString(), por:yo.usuario }).catch(()=>{}); }
        }
        if(aplicarProceso(p)){
          procesoInfo = { ...procesoInfo, por:p.por, fuente:'control' };
          try{ localStorage.setItem('proceso-yesica', JSON.stringify(p)); }catch(e){}
          pintarTodo(); if(abiertoId) abrirDetalle(abiertoId, true);
          if(!procSucio) { procBorr = null; pintarProceso(); }
        }
      });
      onSnapshot(collection(db,"vehiculos"), sn=>{
        autos = []; papelera = []; sn.forEach(d=>{ const x = { id:d.id, ...d.data() }; (x.eliminado ? papelera : autos).push(x); });
        autos.sort((a,b)=> (b.fecha_registro||"").localeCompare(a.fecha_registro||""));
        pintarTodo(); if(cotPendiente) setTimeout(mostrarCotizacion, 300); if(abiertoId) abrirDetalle(abiertoId, true);
      });
    }
  });
});

/* ════════ NAVEGACIÓN ════════ */
const PGS = { hoy:["pgHoy","tbHoy"], clientes:["pgCli","tbCli"], llegadas:["pgLleg","tbLleg"], flota:["pgFlota","tbFlota"], mias:["pgMias","tbMias"], nuevo:["pgNuevo","tbNuevo"], finanzas:["pgFin","tbFin"], archivo:["pgArch","tbArch"], usuarios:["pgUsers","tbUsers"] };
let TITULOS = {   // [ceja, título, palabra en rosa, subtítulo]
  hoy:      ["Hoy",           "Hola,",        "equipo",      ""],
  clientes: ["Clientes",      "Tus",          "clientes",    "Lo que ha pagado cada uno, lo que falta y en qué va su carro."],
  llegadas: ["Llegadas",      "Lo que viene", "en camino",   "Fechas estimadas de llegada, atrasos y carros que ya están en el país."],
  flota:    ["Carros",        "Todos los",    "carros",      "Cada carro con su etapa, lo cobrado y lo que sigue."],
  mias:     ["Tu día",        "Mis",          "tareas",      "Lo que te toca a ti, empezando por lo más próximo."],
  nuevo:    ["Nueva unidad",  "Registra un",  "cliente",     "Una búsqueda personalizada: el carro se le asigna cuando se gane en subasta."],
  finanzas: ["Dinero",        "Panel",        "financiero",  "Inversión, cobros y ganancia de las unidades activas."],
  archivo:  ["Archivo",       "Unidades",     "terminadas",  "Lo que ya completó su proceso o se archivó."],
  usuarios: ["Equipo",        "Equipo y",     "proceso",     "Las tareas de cada proceso, quién las hace, y los permisos de cada persona."],
};
window.ir = function(p){
  if(p==='finanzas' && yo && !verFin()){ toast("No tienes permiso para ver finanzas.","warn"); p='flota'; }
  if(p==='nuevo' && yo && !puedeCrear()){ toast("No tienes permiso para agregar carros.","warn"); p='flota'; }
  if(p==='finanzas') pintarFinanzas();
  if(p==='clientes') pintarClientes();
  if(p==='llegadas') pintarLlegadas();
  if(p==='hoy') pintarHoyPag();
  cerrarMas();
  if(p==='usuarios') setTimeout(()=>{ pintarProceso(); moverPastilla(); }, 0);
  Object.keys(PGS).forEach(k=>{
    document.getElementById(PGS[k][0]).classList.toggle('hidden', k!==p);
    document.getElementById(PGS[k][1])?.classList.toggle('on', k===p);
  });
  const t = TITULOS[p];
  if(t){
    document.getElementById('cejaPagina').textContent = t[0];
    ponTitulo(document.getElementById('tituloPagina'), t[1], t[2]);
    document.getElementById('subPagina').textContent = t[3];
    const sec = document.getElementById(PGS[p][0]); if(sec){ sec.classList.remove('entra'); void sec.offsetWidth; sec.classList.add('entra'); }
    window.__vistos = new Set();  // al cambiar de página las tarjetas vuelven a entrar
    const ph = document.getElementById('pageHead'); if(ph) ph.classList.toggle('hidden', p==='mias');
    document.getElementById('tbMas')?.classList.toggle('on', ['mias','archivo','usuarios'].includes(p) || (p!==rolTab() && ['clientes','llegadas','finanzas'].includes(p)));
  }
  const sr = document.getElementById('statsRow');
  if(sr) sr.classList.toggle('hidden', p!=='flota');
  window.scrollTo({top:0, behavior:'smooth'});
};
window.setF = function(f){
  filtro=f;
  [["todos","fTodos"],["Encargo","fEnc"],["Stock","fStk"],["mios","fMios"]].forEach(([k,id])=>
    document.getElementById(id).classList.toggle('on', k===f));
  moverPastilla();
  pintarFlota();
};
let vehAbierto = false;
window.setTipo = function(t){
  tipoNuevo=t;
  document.getElementById('btEnc').classList.toggle('on', t==="Encargo");
  document.getElementById('btStk').classList.toggle('on', t==="Stock");
  const enc = t==="Encargo";
  document.getElementById('camposCli').style.display = enc ? "" : "none";
  vehAbierto = !enc || !!document.getElementById('fVeh').value.trim();
  pintarBloqueVeh();
  document.getElementById('btnCrear').textContent = enc ? "Registrar cliente" : "Registrar carro";
  TITULOS.nuevo = enc
    ? ["Nueva unidad", "Registra un", "cliente",  "Una búsqueda personalizada: el carro se le asigna cuando se gane en subasta."]
    : ["Nueva unidad", "Registra un", "vehículo", "Un carro que ya compramos para stock. Al venderlo le agregas el cliente."];
  const pg = document.getElementById('pgNuevo');
  if(pg && !pg.classList.contains('hidden')){
    ponTitulo(document.getElementById('tituloPagina'), TITULOS.nuevo[1], TITULOS.nuevo[2]);
    document.getElementById('subPagina').textContent = TITULOS.nuevo[3];
  }
  document.getElementById('tipoAyuda').textContent = enc
    ? "Su lista de tareas se abre sola. El carro se le asigna cuando se gane en subasta."
    : "Su lista de tareas se abre sola. Al venderlo le agregas el cliente desde la ficha.";
};
function pintarBloqueVeh(){
  const enc = tipoNuevo==="Encargo";
  document.getElementById('camposVeh').style.display = vehAbierto ? "" : "none";
  document.getElementById('toggleVeh').disabled = !enc;
  document.getElementById('lbVeh').textContent = enc ? "¿Ya se ganó el carro?" : "Vehículo";
  document.getElementById('lbVehNota').textContent = enc ? (vehAbierto ? "Llena lo que tengas" : "Opcional · se puede asignar después") : "";
  document.getElementById('chevVeh').textContent = enc ? (vehAbierto ? "–" : "+") : "";
}
window.verVehiculo = function(){ if(tipoNuevo!=="Encargo") return; vehAbierto = !vehAbierto; pintarBloqueVeh(); if(vehAbierto) document.getElementById('fVeh').focus(); };


/* ════════ CÁLCULOS ════════ */
function respons(area){ return Object.keys(usersData).filter(u => (usersData[u].areas||[]).includes(area)); }
// Quién hace la tarea: las personas que le pusiste en el tablero; si no tiene, la gente de su área
const personasDe = t => (t.personas||[]).filter(u => usersData[u] || EQUIPO[u]);
function resp(t){ const p = personasDe(t); return p.length ? p : respons(t.a); }
// ¿Es mía? Si la tarea tiene personas, solo de ellas; si no, de quien tenga el área (y de los admin)
function esMia(t){ const p = personasDe(t); return p.length ? (!!yo && p.includes(yo.usuario)) : puede(t.a); }
// ¿Puedo marcarla? La gente asignada, quien tenga el área, o un admin
function puedeT(t){ return puede(t.a) || (!!yo && personasDe(t).includes(yo.usuario)); }
const nombreU = u => usersData[u]?.nombre || EQUIPO[u]?.nombre || u;

// ¿La tarea está completa? En las "multi" solo cuando TODOS los responsables del área marcaron su parte.
function tareaOk(v, t){
  const st = v.tareas?.[t.k];
  if(t.repetible){   // constante: vale unos días y vuelve a salir, hasta que se cumpla su tope
    const h = t.hasta && defT(v).find(x=>x.k===t.hasta);
    if(h && !h.repetible && tareaOk(v,h)) return true;
    const f = st?.ok && st.fecha ? Date.parse(st.fecha) : 0;
    return !!f && (Date.now()-f) < cadaDias(t)*86400000 - 6*3600000;
  }
  if(!t.multi) return !!st?.ok;
  const req = resp(t);
  if(!req.length) return !!st?.ok;          // nadie asignado todavía → funciona como check normal
  const m = st?.marcas || {};
  return req.every(u => !!m[u]);
}
function miMarca(v, t){ return !!(v.tareas?.[t.k]?.marcas || {})[yo?.usuario]; }

/* ── Motor de pasos: logística y venta avanzan a la vez ──
   · Cada tarea va en un carril (logística o venta). Dentro del carril se sigue el orden.
   · Un punto de control pendiente (ganó subasta, llegó, liberado…) frena lo que viene después en los dos carriles.
   · La última tarea (entrega) espera a que todo lo demás esté hecho.
   · Las tareas constantes no frenan a nadie: vuelven a salir cada tantos días hasta que se cumpla su tope. */
const cadaDias = t => Number(t.cada) || (/lunes a viernes|diari/i.test(t.d||'') ? 1 : 7);
const carril = t => t.c || ((['compras','naviera','aduana'].includes(t.a) || esGasto(t)) ? 'log' : 'venta');
const bloq = v => defT(v).filter(t=>!t.opc && !t.repetible);
function activos(v){
  const ls = bloq(v), out = [], visto = {}; let frena = false; const ult = ls[ls.length-1];
  for(const t of ls){
    if(tareaOk(v,t)) continue;
    const c = carril(t);
    if(!visto[c] && !frena && (t!==ult || ls.every(x=> x===t || tareaOk(v,x)))) out.push(t);
    visto[c] = true; if(t.hito) frena = true;
  }
  return out;
}
function faltaAntes(v, t){     // qué debería estar hecho antes de esta tarea
  if(t.opc) return [];
  const ls = bloq(v), ult = ls[ls.length-1], c = carril(t), out = [];
  for(const x of defT(v)){ if(x===t) break; if(x.opc || x.repetible || tareaOk(v,x)) continue; if(carril(x)===c || x.hito || t===ult) out.push(x); }
  return out;
}
function repsActivas(v){ return defT(v).filter(t=> t.repetible && !t.opc && !tareaOk(v,t) && !faltaAntes(v,t).length); }
const pasos = v => [...activos(v), ...repsActivas(v)];
function tareasDe(v){ return bloq(v); }
function progreso(v){
  const ls = tareasDe(v); if(!ls.length) return 0;
  return Math.round(ls.filter(t=> tareaOk(v,t)).length / ls.length * 100);
}
function pendientesMias(v){
  if(!yo) return [];
  return defT(v).filter(t=>{
    if(t.opc || tareaOk(v,t) || !esMia(t)) return false;
    if(t.multi){
      const req = resp(t);
      if(req.length) return req.includes(yo.usuario) && !miMarca(v,t);
    }
    return true;
  });
}
function pagado(v){ return (v.abonos||[]).reduce((s,a)=> s+Number(a.monto||0), 0); }
function saldo(v){ return Math.max(0, Number(v.precio_venta||0) - pagado(v)); }
function faseActual(v){
  const a = activos(v);
  if(a.length) return Math.min(...a.map(t=>t.f));
  const p = tareasDe(v).find(t=> !tareaOk(v,t));
  return p ? p.f : defF(v).length-1;
}

/* ════════ RENDER ════════ */
function pintarTodo(){ pintarStats(); pintarFlota(); pintarMias(); pintarClientes(); pintarLlegadas(); if(yo) ajustarNav(); pintarArchivo(); pintarFinanzas(); pintarCfgNotis(); actualizarTitulo(); }

// Mini gráfico de línea con el avance de cada unidad
function sparkline(vals, w=560, h=64){
  if(!vals.length) vals = [0];
  if(vals.length === 1) vals = [0, vals[0]];
  const max = 100, paso = w/(vals.length-1);
  const pts = vals.map((v,i)=> [i*paso, h - (v/max)*(h-10) - 5]);
  const linea = pts.map((p,i)=>{
    if(i===0) return `M ${p[0]},${p[1]}`;
    const pv = pts[i-1], cx = (pv[0]+p[0])/2;
    return `C ${cx},${pv[1]} ${cx},${p[1]} ${p[0]},${p[1]}`;
  }).join(" ");
  const area = `${linea} L ${w},${h} L 0,${h} Z`;
  const ult = pts[pts.length-1];
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="width:100%;height:${h}px;overflow:visible">
    <defs>
      <linearGradient id="spGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--brand)" stop-opacity=".28"/>
        <stop offset="100%" stop-color="var(--brand)" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="spLine" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="var(--cyan)"/><stop offset="100%" stop-color="var(--brand)"/>
      </linearGradient>
    </defs>
    <path d="${area}" fill="url(#spGrad)"/>
    <path d="${linea}" fill="none" stroke="url(#spLine)" stroke-width="2.5" stroke-linecap="round"
      />
    <circle cx="${ult[0]}" cy="${ult[1]}" r="4.5" fill="var(--brand)" />
  </svg>`;
}

const COLORES_AV = ["#ff2e88","#22e2e2","#34d399","#fbbf24","#a78bfa","#fb7185","#38bdf8"];
function avatarDe(u, i){
  const n = usersData[u]?.nombre || u;
  return `<span class="avatar" title="${esc(n)}" style="background:${COLORES_AV[i % COLORES_AV.length]}">${esc(n.charAt(0).toUpperCase())}</span>`;
}

function pintarStats(){
  const act = autos.filter(a=>!a.archivado);
  const venta   = act.reduce((s,a)=> s+Number(a.precio_venta||0), 0);
  const cobrado = act.reduce((s,a)=> s+pagado(a), 0);
  const porCobrar = act.reduce((s,a)=> s+saldo(a), 0);
  const avance = act.length ? Math.round(act.reduce((s,a)=>s+progreso(a),0)/act.length) : 0;
  const enc = act.filter(a=>a.tipoProceso==="Encargo").length;
  const stk = act.length - enc;

  contar('sTot', act.length, n=>String(Math.round(n)));
  document.getElementById('sEnc').innerText = enc;
  document.getElementById('sStk').innerText = stk;
  document.getElementById('sMix').innerText = act.length ? `${enc} por encargo · ${stk} en stock` : "sin unidades";
  contar('sPro', avance, n=>Math.round(n)+"%");
  document.getElementById('sProBar').style.width = avance + "%";
  contar('sSal', porCobrar, n=>money(Math.round(n)));
  document.getElementById('sCobrado').innerText = venta ? `cobrado ${money(cobrado)} de ${money(venta)}` : "—";
  contar('sMias', yo ? siguientesMios().length : 0, n=>String(Math.round(n)));
  { const e = document.getElementById('sMiasSub'), m = yo ? contarMias() : 0; if(e) e.textContent = m ? `de ${m} tareas tuyas en total` : 'el siguiente paso de cada carro'; }
}
function ponTitulo(el, base, acento){
  if(!el) return;
  const clave = base+'|'+acento; if(el.dataset.clave===clave) return; el.dataset.clave = clave;
  // Texto normal + palabra en rosa. La entrada es una sola animación del título completo
  // (las animaciones palabra por palabra con texto degradado se trababan en Chrome/Safari).
  el.innerHTML = esc(base) + ' <em>' + esc(acento) + '</em>';
  el.classList.remove('entra-t'); void el.offsetWidth; el.classList.add('entra-t');
}
const _valores = {};
const quietos = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function contar(id, destino, fmt){
  const el = document.getElementById(id); if(!el) return;
  const desde = _valores[id] ?? 0; _valores[id] = destino;
  if(desde===destino || quietos()){ el.textContent = fmt(destino); return; }
  const t0 = performance.now(), dur = 1100;
  const paso = t => { const k = Math.min(1,(t-t0)/dur), e = 1-Math.pow(1-k,3);
    el.textContent = fmt(desde + (destino-desde)*e); if(k<1) requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
}

/* La ruta del carro: un punto por fase, la línea se llena con el avance real */
function etapas(v){
  const ls = tareasDe(v), fa = faseActual(v), enCurso = new Set(activos(v).map(t=>t.f));
  return defF(v).map((fn,fi)=>{
    const ts = ls.filter(t=>t.f===fi), h = ts.filter(t=>tareaOk(v,t)).length;
    const done = ts.length>0 && h===ts.length;
    return { n: fn.replace(/^\d+\s*·\s*/,''), done, cur: !done && (fi===fa || enCurso.has(fi)), pct: ts.length ? h/ts.length : 0, h, tot: ts.length };
  });
}
function ruta(v, grande=false){
  const e = etapas(v);
  const puntos = e.map((x,i)=>`
    <span class="ruta-p ${x.done?'ok':x.cur?'cur':''}" title="${esc(x.n)}">${x.done?ico('ok',grande?12:9,3):(grande?(i+1):'')}</span>
    ${i<e.length-1?`<span class="ruta-l"><i style="width:${x.done?100:x.cur?Math.round(x.pct*100):0}%"></i></span>`:''}`).join('');
  const nombres = grande ? `<div class="ruta-n" style="grid-template-columns:repeat(${e.length},1fr)">${e.map(x=>
      `<span class="${x.done?'ok':x.cur?'cur':''}">${esc(x.n)}<em>${x.h} de ${x.tot}</em></span>`).join('')}</div>` : '';
  return `<div class="ruta ${grande?'grande':''}">${puntos}</div>${nombres}`;
}

/* Reparación: un carro de stock que llega sin venderse se puede mandar al taller.
   Al activarlo aparecen sus tareas (llevar al taller, pagar, terminada, precio, fotos reales). */
const llegoSinVender = v => v.tipoProceso!=="Encargo" && !!v.tareas?.s11?.ok && !v.tareas?.s06?.ok;
function barraRepara(v){
  if(v.tipoProceso==="Encargo" || !T_STK.some(t=>t.rep)) return '';
  const puedo = yo?.admin || puedeCrear();
  if(v.reparar) return `<div class="rep-b on">${ico("ok",13,2.4)}<span class="flex-1">Este carro se repara antes de venderse</span>${puedo?`<button class="hp-lnk" onclick="setReparar('${v.id}',false)">Quitar</button>`:''}</div>`;
  if(!puedo || !llegoSinVender(v)) return '';
  return `<div class="rep-b"><span class="flex-1">Llegó sin venderse. ¿Se repara?</span>
    <button class="btn-p px-3 py-1.5" onclick="setReparar('${v.id}',true)">Sí, se repara</button>
    ${v.sinReparar?'':`<button class="btn-g px-3 py-1.5" onclick="setReparar('${v.id}',null)">Se vende así</button>`}</div>`;
}
window.setReparar = async function(id, val){
  if(!(yo?.admin || puedeCrear())){ toast("No tienes permiso para cambiar esto.","err"); return; }
  const v = autos.find(a=>a.id===id); if(!v) return;
  if(val===false){ const hechas = T_STK.filter(t=>t.rep && v.tareas?.[t.k]?.ok).length;
    if(hechas && !await dialogo({ titulo:'¿Quitar la reparación?', texto:`Ya hay ${hechas} paso${hechas>1?'s':''} de reparación marcado${hechas>1?'s':''}. No se borran: vuelven a salir si la activas otra vez.`, ok:'Quitar' })) return; }
  const datos = val===null ? { sinReparar:true } : { reparar:val, sinReparar:false };
  try{ await updateDoc(doc(db,"vehiculos",id), datos); registrar('reparar', id, val===null?'Decidió venderlo sin reparar':val?'Lo mandó a reparar':'Quitó la reparación'); toast(val===null?"Listo: se vende así.":val?"Listo: se agregaron los pasos de reparación.":"Reparación quitada."); }
  catch(e){ toast("No se pudo: "+(e.code||e.message),"err"); }
};

// Tareas de las que depende el estado del carro (no se pueden quitar del proceso)
const LLAVES = v => v.tipoProceso==="Encargo" ? {gan:"e06", nav:"e09", lleg:"e14", lib:"e21", ent:"e25"} : {gan:"s01", nav:"s04", lleg:"s11", lib:"s14", ent:"s20"};
const FIJAS = ["e06","e09","e14","e21","e25","s01","s04","s11","s14","s20"];
/* Estado visible de la unidad, sacado de las tareas que ya se marcaron (mismas palabras que la web) */
function estadoDe(v){
  const enc = v.tipoProceso==="Encargo";
  const ok = k => { const t = defT(v).find(x=>x.k===k); return t ? tareaOk(v,t) : false; };
  const K = LLAVES(v);
  if(!tareasDe(v).some(t=>!tareaOk(v,t)) || ok(K.ent)) return {t:"Entregado", c:"e-neutro"};
  if(ok(K.lib))  return {t:"Liberado", c:"e-solido"};
  if(ok(K.lleg)) return {t:"En el país", c:"e-rosa"};
  if(ok(K.nav))  return {t:"En camino", c:"e-verde"};
  if(enc && !v.vehiculo) return {t:"Buscando carro", c:"e-ambar"};
  if(ok(K.gan) || v.vehiculo) return {t:"Ganado en subasta", c:"e-rosa"};
  return {t:"Por iniciar", c:"e-neutro"};
}
const pillEstado = v => { const e = estadoDe(v); return `<span class="estado ${e.c}">${e.c==='e-verde'?'<span class="dot"></span>':''}${e.t}</span>`; };

/* ── Fechas: último avance, atrasos y llegada estimada ── */
const DIAS_ALERTA = 7;
const ms_ = x => typeof x==='number' ? x : (Date.parse(x)||0);
function ultimoAvance(v){
  let m = ms_(v.fecha_registro) || ms_(v.creado) || 0;
  Object.values(v.tareas||{}).forEach(st=>{
    if(st?.ok && st.fecha) m = Math.max(m, ms_(st.fecha));
    Object.values(st?.marcas||{}).forEach(x=> m = Math.max(m, ms_(x)));
  });
  (v.abonos||[]).forEach(a=> m = Math.max(m, ms_(a.fecha)));
  return m;
}
const diasDesde = t => t ? Math.max(0, Math.floor((Date.now()-t)/86400000)) : null;
// Cada tarea tiene su plazo: pagar la subasta avisa a los 2 días; lo demás a los 7 (se puede cambiar en Equipo).
const plazoDe = t => Number(t.plazo) || (esGasto(t) && /subasta/i.test(t.t||'') ? 2 : DIAS_ALERTA);
function atraso(v){
  if(v.archivado) return null;
  const act = activos(v); if(!act.length) return null;
  const d = diasDesde(ultimoAvance(v)); if(d==null) return null;
  const lleg = LLAVES(v).lleg, otros = act.filter(t=>t.k!==lleg);
  if(otros.length){ const p = Math.min(...otros.map(plazoDe)); if(d>=p) return d; }
  if(act.some(t=>t.k===lleg)){   // esperando el barco: no es atraso mientras no pase la fecha de llegada
    if(v.eta){ const tarde = Math.floor((Date.now() - Date.parse(v.eta+'T12:00:00'))/86400000); return tarde>2 ? Math.max(d,tarde) : null; }
    return d>=21 ? d : null;
  }
  return null;
}
function etaInfo(v){
  if(!v.eta) return null;
  const e = estadoDe(v).t; if(!['Ganado en subasta','En camino','Por iniciar'].includes(e)) return null;
  const d = Math.round((Date.parse(v.eta+'T12:00:00') - Date.now())/86400000);
  const f = new Date(v.eta+'T12:00:00').toLocaleDateString('es-SV',{day:'numeric',month:'short'}).replace('.','');
  return { d, f, txt: d>1 ? `Llega en ${d} días` : d===1 ? 'Llega mañana' : d===0 ? 'Llega hoy' : `Debía llegar el ${f}`, tarde: d<0 };
}
function chipsFecha(v){
  const a = atraso(v), e = etaInfo(v), out = [];
  if(a!=null) out.push(`<span class="fx fx-w" title="Último avance hace ${a} días">${ico("alerta",12,2)} ${a} días sin avance</span>`);
  if(e) out.push(`<span class="fx ${e.tarde?'fx-w':'fx-i'}">${ico("avion",12,2)} ${e.txt}</span>`);
  return out.join('');
}

/* ── Costo real del carro: lo pagado a proveedores (tareas de gasto) + otros gastos ── */
const RX_GASTO = /^(pagar|pagos?\b|cancelar impuestos|pago de impuestos)/i;
const esGasto = t => t.gasto!==undefined ? !!t.gasto : (!t.pago && RX_GASTO.test(t.t||''));
/* El dinero sensible vive aparte, en finanzas/{carro}: solo lo leen quienes tienen "Ver finanzas".
   (Mientras se mudan los datos viejos, se lee también lo que quedó dentro del carro.) */
let finMap = {}, finSub = false, migrado = false, papelera = [], gastosEmp = [], mesFin = new Date().toISOString().slice(0,7);
const autosTodos = () => [...autos, ...papelera];
const F = v => finMap[v.id] || {};
const costoCompra = v => Number(F(v).costo_subasta ?? v.costo_subasta ?? 0);
const gastosDe = v => F(v).gastos ?? v.gastos ?? [];
const montoDe = (v,k) => { const m = F(v).montos?.[k]; return m!==undefined ? m : v.tareas?.[k]?.monto; };
const cotDe = v => F(v).cotizacion ?? v.cotizacion ?? null;
const guardarFin = (id, datos) => setDoc(doc(db,"finanzas",id), datos, { merge:true });
const tieneMonto = m => m!=null && m!=='';
function costosDe(v){
  const items = []; let compraReg = false;
  defT(v).filter(esGasto).forEach(t=>{
    const st = v.tareas?.[t.k];
    const mt = montoDe(v,t.k); if(tieneMonto(mt)){ items.push({ n:t.t, m:Number(mt)||0, k:t.k }); if(t.a==='compras') compraReg = true; }
  });
  gastosDe(v).forEach((g,i)=> items.push({ n:g.concepto||'Gasto', m:Number(g.monto)||0, i, fecha:g.fecha }));
  if(!compraReg && costoCompra(v)) items.unshift({ n:'Compra en subasta', m:costoCompra(v), est:true });
  const total = items.reduce((s,x)=> s + x.m, 0);
  const faltan = defT(v).filter(t=> esGasto(t) && tareaOk(v,t) && !tieneMonto(montoDe(v,t.k))).length;
  return { items, total, faltan };
}
const gananciaDe = v => Number(v.precio_venta||0) - costosDe(v).total;

/* Portada del carro: su foto si la tiene; si no, un dibujo según el tipo */
const RX_SUV = /cr-?v|rav ?4|tucson|sportage|outlander|cx-?\d|rogue|explorer|highlander|santa ?fe|equinox|escape|pilot|4runner|tahoe|suburban|cherokee|wrangler|kicks|seltos|kona|venue|hr-?v|forester|crosstrek|tiguan|pathfinder|murano|sorento|telluride|palisade|trax|blazer|traverse|edge|bronco|compass|renegade|x-?trail|qashqai|soul|hilux|tacoma|frontier|ranger|tundra|silverado|f-?150|ram\b|l200|navara|suv|camioneta|pick ?up/i;
function portada(v){
  if(v.portada || v.foto){ const src = v.portada || esc(v.foto);   // fondo borroso + foto completa encima
    return `<img src="${src}" alt="" aria-hidden="true" loading="lazy" decoding="async" class="vc-bg"><img src="${src}" alt="" loading="lazy" decoding="async" class="vc-img">`; }
  const tipo = !v.vehiculo ? 'q' : (RX_SUV.test(v.vehiculo) ? 'suv' : 'car');
  const tono = {'e-verde':'t-verde','e-rosa':'t-rosa','e-ambar':'t-ambar','e-solido':'t-rosa'}[estadoDe(v).c] || 't-gris';
  return `<div class="vc-dib ${tono}"><svg viewBox="0 0 320 ${tipo==='suv'?120:110}" aria-hidden="true"><use href="#s-${tipo}"/></svg></div>`;
}
async function achicarFoto(file, max=1600){
  try{
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max/Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width*k); c.height = Math.round(bmp.height*k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r=> c.toBlob(b=> r(b||file), 'image/jpeg', .82));
  }catch(e){ return file; }
}
/* ════════ FOTOS GUARDADAS EN LA BASE DE DATOS (sin Storage) ════════
   Se achican en el teléfono y se guardan en fotos/{id}. Solo las ve el equipo con sesión. */
async function aDataURL(file, max, q){
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max/Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width*k); c.height = Math.round(bmp.height*k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
const leerArchivo = f => new Promise((res,rej)=>{ const r = new FileReader(); r.onload = ()=>res(r.result); r.onerror = rej; r.readAsDataURL(f); });
async function guardarFotoDB(file, carro, tarea){
  let data, mini = null; const pdf = file.type==='application/pdf';
  if(pdf){
    if(file.size > 700*1024) throw new Error("El PDF pesa más de 700 KB. Mándale una captura de pantalla en su lugar.");
    data = await leerArchivo(file);
  } else {
    if(!/^image\//.test(file.type||'image/')) throw new Error("Solo fotos o PDF.");
    data = await aDataURL(file, 1600, .78);
    if(data.length > 900000) data = await aDataURL(file, 1200, .66);
    if(data.length > 900000) data = await aDataURL(file, 1000, .55);
    mini = await aDataURL(file, 220, .6);
  }
  const r = await addDoc(collection(db,"fotos"), { carro, tarea:tarea||null, data, tipo: pdf?'pdf':'img', nombre:file.name||'foto', por:yo.usuario, fecha:new Date().toISOString() });
  return { fid:r.id, mini, tipo: pdf?'pdf':'img' };
}
window.verFoto = async function(fid, url){
  if(url){ window.open(url,'_blank'); return; }
  const ov = document.createElement('div'); ov.className = 'visor';
  ov.innerHTML = `<div class="visor-c"><p class="t-xs">Cargando…</p></div><button class="visor-x" aria-label="Cerrar">${ico("cerrar",18,2)}</button>`;
  const fin = ()=> ov.remove(); ov.querySelector('.visor-x').onclick = fin; ov.addEventListener('click', e=>{ if(e.target===ov) fin(); });
  document.body.appendChild(ov);
  try{
    const sn = await getDoc(doc(db,"fotos",fid)); if(!sn.exists()) throw new Error("No se encontró la foto.");
    const f = sn.data();
    ov.querySelector('.visor-c').innerHTML = (f.tipo==='pdf'
      ? `<iframe src="${f.data}" title="${esc(f.nombre)}"></iframe>`
      : `<img src="${f.data}" alt="${esc(f.nombre)}">`) +
      `<div class="visor-pie"><span class="t-xs">${esc(f.nombre)} · ${esc(nombreU(f.por))} · ${fch(ms_(f.fecha))}</span><a class="btn-g px-3 py-2" href="${f.data}" download="${esc(f.nombre||'comprobante')}">Descargar</a></div>`;
  }catch(e){ ov.querySelector('.visor-c').innerHTML = `<p class="t-sm">No se pudo abrir: ${esc(e.message||e.code)}</p>`; }
};
async function subirPortadaArchivo(id, file){
  if(!file) return;
  if(!/^image\//.test(file.type||'image/')){ toast("Elige una imagen.","warn"); return; }
  toast("Subiendo foto…","warn");
  try{
    const portada = await aDataURL(file, 900, .72);
    const g = await guardarFotoDB(file, id, 'portada');
    await updateDoc(doc(db,"vehiculos",id), { portada, fotoId:g.fid });
    registrar('foto', id, 'Puso la foto del carro');
    toast("Foto del carro guardada.");
  }catch(e){ toast("No se pudo subir: "+(e.message||e.code), "err"); }
}
window.verFotoNueva = inp => {
  const box = document.getElementById('fFotoVista'); if(!box) return;
  const f = inp.files && inp.files[0];
  box.innerHTML = f ? `<img src="${URL.createObjectURL(f)}" alt="">` : '';
  box.closest('.foto-in')?.classList.toggle('con', !!f);
  const t = document.getElementById('fFotoTxt'); if(t) t.textContent = f ? 'Cambiar foto' : 'Toca para elegir una foto';
};
window.subirPortada = (id, inp) => { const f = inp.files && inp.files[0]; inp.value = ""; subirPortadaArchivo(id, f); };
window.quitarPortada = async id => {
  if(!confirm("¿Quitar la foto de este carro?")) return;
  try{ await updateDoc(doc(db,"vehiculos",id), { foto:"", portada:"", fotoId:"" }); toast("Foto quitada."); }catch(e){ toast("No se pudo: "+e.code,"err"); }
};

/* Lo tuyo de hoy: las 3 primeras tareas, arriba de la flota */
function pintarHoy(items, hechasHoy){
  const box = document.getElementById('hoyFlota'); if(!box) return;
  const nom = (yo?.nombre||"").split(" ")[0];
  const d = new Date(), fecha = d.toLocaleDateString('es-SV',{weekday:'long', day:'numeric', month:'short'}).replace('.','');
  const carros = autos.filter(a=>!a.archivado).length;
  TITULOS.flota = [fecha, "Hola,", nom || "equipo",
    items.length ? `Te tocan ${items.length} tarea${items.length>1?'s':''} · ${carros} carro${carros===1?'':'s'} en proceso` : `Nada pendiente para ti · ${carros} carro${carros===1?'':'s'} en proceso`];
  const pg = document.getElementById('pgFlota');
  if(pg && !pg.classList.contains('hidden')){
    document.getElementById('cejaPagina').textContent = TITULOS.flota[0];
    ponTitulo(document.getElementById('tituloPagina'), TITULOS.flota[1], TITULOS.flota[2]);
    document.getElementById('subPagina').textContent = TITULOS.flota[3];
  }
  if(!items.length){
    box.innerHTML = hechasHoy ? `<div class="hoy-web vacio-hoy"><span class="hoy-ck on">${ico("ok",13,3)}</span><p>Terminaste lo tuyo de hoy. <b>${hechasHoy}</b> hecha${hechasHoy>1?'s':''}.</p></div>` : "";
    return;
  }
  const top = items.slice(0,3);
  box.innerHTML = `<div class="hoy-web">
    <div class="hoy-cab">
      <div><p class="ceja" style="margin:0">Lo tuyo de hoy</p>
        <p class="hoy-tt">${hechasHoy?`Llevas <b>${hechasHoy}</b> · `:''}empieza por ${top.length===1?'esta':'estas'}</p></div>
      ${items.length>top.length?`<button onclick="ir('mias')" class="hoy-link">Ver las ${items.length} <span aria-hidden="true">→</span></button>`:''}
    </div>
    <div class="hoy-lista">${top.map(({v,t})=>{
      const modo = t.foto ? 'foto' : (t.multi && resp(t).length ? 'multi' : 'ok');
      return `<div class="hoy-fila" onclick="abrirDetalle('${v.id}')">
        <button class="hoy-ck" title="${modo==='foto'?'Subir comprobante':'Marcar como hecha'}" onclick="event.stopPropagation();hoyMarcar(this,'${v.id}','${t.k}','${modo}')">${modo==='foto'?ico("clip",13,2):ico("ok",13,3)}</button>
        <div class="min-w-0 flex-1"><p class="hoy-t">${esc(t.t)}</p>
          <p class="hoy-m">${esc(v.vehiculo)||"Carro por asignar"}${v.nombreCliente?` · ${esc(v.nombreCliente)}`:""}</p></div>
        <span class="hoy-area" title="${esc(areaN(t.a))}">${areaI(t.a,14)}</span>
      </div>`;}).join('')}</div>
  </div>`;
}
window.hoyMarcar = function(btn, id, k, modo){
  if(modo==='foto'){ abrirDetalle(id); setTimeout(()=>irATarea(id,k),80); return; }
  btn.classList.add('on'); btn.closest('.hoy-fila')?.classList.add('hecha');
  setTimeout(()=> modo==='multi' ? marcarMulti(id,k,false) : marcar(id,k,false), 280);
};

function pintarFlota(){
  const cont = document.getElementById('flota');
  const q = (document.getElementById('buscar').value||"").toLowerCase().trim();
  let ls = autos.filter(a=>!a.archivado);
  const cuenta = (id,n) => { const e=document.getElementById(id); if(e) e.textContent = n; };
  cuenta('cTodos', ls.length); cuenta('cEnc', ls.filter(a=>a.tipoProceso==="Encargo").length);
  cuenta('cStk', ls.filter(a=>a.tipoProceso!=="Encargo").length); cuenta('cMios', ls.filter(a=>pendientesMias(a).length>0).length);
  if(filtro==="Encargo") ls = ls.filter(a=>a.tipoProceso==="Encargo");
  if(filtro==="Stock")   ls = ls.filter(a=>a.tipoProceso!=="Encargo");
  if(filtro==="mios")    ls = ls.filter(a=> pendientesMias(a).length>0);
  pintarEtapasF(ls);
  if(filtroEt!=='todas') ls = ls.filter(a=> grupoEtapa(a)===filtroEt);
  if(q) ls = ls.filter(a => [a.vehiculo,a.nombreCliente,a.vin,a.plataforma,a.deseoCliente,a.telefonoCliente].join(" ").toLowerCase().includes(q));
  const rl = document.getElementById('resLinea'); if(rl) rl.innerHTML = `Mostrando <b>${ls.length}</b> ${ls.length===1?'unidad':'unidades'}`;
  const ib = document.getElementById('icoBuscar'); if(ib && !ib.innerHTML) ib.innerHTML = ico("buscar",16,2);

  if(!ls.length){
    cont.innerHTML = `<div class="vacio">
      <div style="color:var(--t3)">${ico("flota",30,1.3)}</div>
      <p class="t-md mt-3">${q||filtro!=="todos" ? "Ninguna unidad coincide" : "Todavía no hay unidades"}</p>
      <p class="t-sm mt-1">${q||filtro!=="todos" ? "Prueba con otro nombre o cambia el filtro." : "Registra la primera en Nueva unidad."}</p></div>`;
    return;
  }

  const vistos = (window.__vistos ||= new Set()); let n = 0;
  cont.innerHTML = ls.map(v=>{
    const nueva = !vistos.has(v.id); vistos.add(v.id);
    const retraso = nueva ? Math.min(n++,5)*60 : 0;
    const mias = pendientesMias(v).length;
    const enc = v.tipoProceso==="Encargo";
    const pv = pasos(v), sig = pv.find(t=>pendientesMias(v).some(m=>m.k===t.k)) || pv[0] || tareasDe(v).find(t=> !tareaOk(v,t));
    const cob = pagado(v), vta = Number(v.precio_venta||0), falta = saldo(v);
    const et = etapas(v), fa = et.findIndex(x=>x.cur), eAct = et[fa>=0?fa:et.length-1];
    const hechas = tareasDe(v).filter(t=>tareaOk(v,t)).length, tot = tareasDe(v).length;
    const sigMia = sig && pendientesMias(v).some(t=>t.k===sig.k);
    const sub = [enc?'Encargo':'Stock', v.nombreCliente ? esc(v.nombreCliente) : (!enc ? '<span style="color:var(--warn)">Sin cliente</span>' : ''), v.vehiculo ? esc(v.plataforma) : ''].filter(Boolean).join(' · ');
    return `<article class="vcard v2${nueva?' pop':''}" style="${nueva?`animation-delay:${retraso}ms;--d:${retraso}ms`:''}" onclick="abrirDetalle('${v.id}')">
      <div class="vc-cover">${portada(v)}
        <div class="vc-sombra"></div>
        <div class="vc-chip">${pillEstado(v)}</div>
        <div class="vc-over">
          <div class="vc-pr min-w-0">${v.vehiculo
            ? `<small>Venta</small><span class="num">${vta?money(vta):'Por definir'}</span>`
            : `<small>Busca</small><span class="vc-busca">${esc(v.deseoCliente||'Por definir')}</span>`}</div>
          ${!verCobros() ? '' : falta>0 && (cob>0 || v.nombreCliente) ? `<span class="vc-falta">Falta ${money(falta)}</span>` : (vta && falta===0 ? `<span class="vc-falta ok">Pagado</span>` : '')}
        </div>
      </div>
      <div class="vc-cuerpo">
        <h3 class="vc-t">${esc(v.vehiculo) || (v.nombreCliente ? "Encargo de "+esc(v.nombreCliente.split(" ")[0]) : "Carro por asignar")}</h3>
        <p class="vc-sub">${sub}</p>
        ${chipsFecha(v) ? `<div class="vc-fx">${chipsFecha(v)}</div>` : ''}
        <div class="vc-barras">${et.map(x=>`<span title="${esc(x.n)}"><b style="width:${x.done?100:Math.round(x.pct*100)}%"></b></span>`).join('')}</div>
        <div class="vc-etq"><span class="min-w-0 truncate">Etapa ${Math.min(fa>=0?fa+1:et.length,et.length)} de ${et.length} · <b>${esc(eAct.n)}</b></span><span class="num">${hechas}/${tot}</span></div>
        ${sig ? `<div class="vc-sigue${sigMia?' mia':''}"><span class="vc-ck"></span><div class="min-w-0"><small>${sigMia?'Te toca':'Sigue'}</small><p class="truncate">${esc(sig.t)}</p></div>${mias>1?`<em class="num">+${mias-1}</em>`:''}</div>`
              : `<div class="vc-sigue listo"><span class="vc-ck">${ico("ok",12,3)}</span><div><small>Listo</small><p>Proceso completo</p></div></div>`}
      </div>
    </article>`;
  }).join("");
  requestAnimationFrame(moverPastilla);
}
window.pintarFlota = pintarFlota;   // el buscador lo llama desde el HTML

function pintarMias(){
  const cont = document.getElementById('mias'); if(!yo || !cont) return;

  const items = [];
  autos.filter(a=>!a.archivado).forEach(v=> pendientesMias(v).forEach(t=> items.push({v,t})));
  // "ahora" = el siguiente paso de ese carro (lo mismo que avisa Telegram); lo demás viene después
  const sig = siguientesMios(), esAhora = new Set(sig.map(x=> x.v.id+'|'+x.t.k));
  const orden = new Map(sig.map((x,i)=>[x.v.id+'|'+x.t.k, i]));
  items.forEach(it=> it.ahora = esAhora.has(it.v.id+'|'+it.t.k));
  items.sort((a,b)=> (b.ahora-a.ahora) || ((orden.get(a.v.id+'|'+a.t.k)??0) - (orden.get(b.v.id+'|'+b.t.k)??0)));
  const nAhora = items.filter(i=>i.ahora).length;
  const bm = document.getElementById('badgeMias');
  bm.innerText = nAhora; bm.classList.toggle('cero', nAhora===0);

  // Cuántas se han completado hoy (de mis áreas) para dar sensación de avance
  const hoy = new Date().toDateString();
  let hechasHoy = 0, totalMias = items.length;
  autos.filter(a=>!a.archivado).forEach(v=> defT(v).forEach(t=>{
    if(t.opc || !esMia(t)) return;
    const st = v.tareas?.[t.k];
    if(st?.ok && st.fecha && new Date(st.fecha).toDateString()===hoy) hechasHoy++;
    if(t.multi){ const m = st?.marcas?.[yo.usuario]; if(m && new Date(m).toDateString()===hoy) hechasHoy++; }
  }));
  const totalDia = hechasHoy + totalMias;
  const pctDia = totalDia ? Math.round((hechasHoy/totalDia)*100) : 100;
  window.__hechasHoy = hechasHoy; pintarHoyPag();

  document.getElementById('miasAnillo').innerHTML = `<div class="hoy-box"><p class="num">${hechasHoy}</p><p class="t-xs">hecha${hechasHoy===1?'':'s'} hoy</p></div>`;
  const tit = document.getElementById('miasTitulo');
  const sub = document.getElementById('miasSub');
  const h = new Date().getHours();
  const saludo = (h<12?"Buenos días":h<19?"Buenas tardes":"Buenas noches") + ", " + (yo.nombre||"").split(" ")[0];
  ponTitulo(tit, saludo.split(", ")[0] + ",", (yo.nombre||"").split(" ")[0]);
  if(!items.length){
    sub.innerText = hechasHoy ? `Completaste ${hechasHoy} tarea${hechasHoy>1?"s":""} hoy. Día limpio.` : "No tienes nada pendiente por ahora.";
  } else {
    sub.innerText = (hechasHoy ? `Llevas ${hechasHoy} hecha${hechasHoy>1?"s":""} hoy · ` : "") +
      (nAhora ? `${nAhora} te toca${nAhora>1?"n":""} ahora` : "Nada te toca ahora mismo") +
      (items.length-nAhora ? ` · ${items.length-nAhora} más adelante` : "");
  }

  if(!items.length){
    cont.innerHTML = `<div class="glass rounded-3xl p-14 text-center fade-up">
      <div class="flex justify-center mb-3" style="color:${hechasHoy?'var(--ok)':'var(--t3)'}">${ico(hechasHoy?"ok":"tareas",38,1.3)}</div>
      <p class="t-lg">${hechasHoy?"Terminaste todo":"Sin pendientes"}</p>
      <p class="text-xs mt-1.5" style="color:var(--t3)">${hechasHoy?"Puedes tomarte un respiro.":"Cuando te asignen algo aparecerá aquí."}</p>
    </div>`;
    return;
  }

  // Tarea en foco: la primera de la lista, grande y con su botón
  const f0 = items[0];
  const accionFoco = f0.t.multi && resp(f0.t).length
      ? `<button onclick="event.stopPropagation();marcarMulti('${f0.v.id}','${f0.t.k}',false)" class="btn-p btn-lg">${ico("ok",16,2.4)} Marcar mi parte</button>`
      : f0.t.foto
        ? `<button onclick="event.stopPropagation();abrirDetalle('${f0.v.id}');setTimeout(()=>irATarea('${f0.v.id}','${f0.t.k}'),80)" class="btn-p btn-lg">${ico("foto",16,2)} Subir comprobante</button>`
        : `<button onclick="event.stopPropagation();marcarDesdeLista('${f0.v.id}','${f0.t.k}')" class="btn-p btn-lg">${ico("ok",16,2.4)} Marcar como hecha</button>`;
  const foco = `<div class="hero-sig cta-web fade-up" id="tc-${f0.v.id}-${f0.t.k}">
      <div class="blob b1" aria-hidden="true"></div><div class="blob b2" aria-hidden="true"></div>
      <div class="flex items-center justify-between gap-2">
        <p class="ceja" style="margin:0">${f0.ahora?"Empieza por aquí":"Lo próximo que viene"}</p>
        <span class="chip chip-gr">${areaI(f0.t.a,13)} ${esc(areaN(f0.t.a))}</span>
      </div>
      <p class="hero-t mt-4">${esc(f0.t.t)}</p>
      <p class="t-sm mt-1.5">${esc(f0.v.vehiculo)||"Carro por asignar"}${f0.v.nombreCliente?` · ${esc(f0.v.nombreCliente)}`:""}</p>
      ${f0.t.d?`<p class="t-xs mt-2" style="line-height:1.5">${esc(f0.t.d)}</p>`:""}
      <div class="flex items-center gap-2 mt-4 flex-wrap">
        ${accionFoco}
        <button onclick="abrirDetalle('${f0.v.id}')" class="btn-ghost-web">Ver unidad <span aria-hidden="true">→</span></button>
      </div>
      <span id="chk-${f0.v.id}-${f0.t.k}" class="hidden"></span>
    </div>`;

  const resto = items.slice(1);
  const yaToca = resto.filter(i=>i.ahora), luego = resto.filter(i=>!i.ahora);
  const grupos = {};
  luego.forEach(it => (grupos[it.v.id] ||= []).push(it));   // lo que viene, agrupado por carro
  const MAX = 3;
  const nomV = v => esc(v.vehiculo)||(v.nombreCliente?"Encargo de "+esc(v.nombreCliente.split(" ")[0]):"Carro por asignar");
  const tarjeta = ({v,t}, conCarro) => `
      <div class="task-card" id="tc-${v.id}-${t.k}"
           onclick="${t.foto?`abrirDetalle('${v.id}')`:`marcarDesdeLista('${v.id}','${t.k}')`}">
        <div class="task-check" id="chk-${v.id}-${t.k}">${t.foto?ico("clip",13,2):ico("ok",14,2.4)}</div>
        <div class="flex-1 min-w-0">
          <p class="task-title truncate">${esc(t.t)}</p>
          <p class="task-meta truncate">${conCarro?`<b style="color:var(--t1);font-weight:500">${nomV(v)}</b> · `:""}${esc(areaN(t.a))}${personasDe(t).length?` · ${esc(personasDe(t).map(nombreU).join(", "))}`:""}${t.multi&&resp(t).length?` · tu parte (${resp(t).filter(u=>(v.tareas?.[t.k]?.marcas||{})[u]).length}/${resp(t).length})`:""}</p>
        </div>
        ${t.foto?`<span class="chip chip-wn flex-shrink-0 solo-pc">comprobante</span><span class="solo-movil flex-shrink-0" style="color:var(--warn)" title="Pide comprobante">${ico("clip",15,1.8)}</span>`:""}
        <button onclick="event.stopPropagation();abrirDetalle('${v.id}')" class="tk-ir" title="Ver el carro" aria-label="Ver el carro">${ico("flecha",15,1.8)}</button>
      </div>`;

  cont.innerHTML = foco
    + (yaToca.length ? `<p class="ceja" style="margin:34px 0 10px 2px">También te toca ahora · ${yaToca.length}</p><div class="lista">${yaToca.map(it=>tarjeta(it,true)).join("")}</div>` : "")
    + (luego.length ? `<p class="ceja" style="margin:34px 0 2px 2px">Más adelante · ${luego.length}</p><p class="t-xs" style="margin:0 0 6px 2px">Se activan cuando el carro llegue a ese paso. Puedes adelantarlas si ya las hiciste.</p>` : "")
    + Object.keys(grupos).map(a=>`
    <div class="group-head" onclick="abrirDetalle('${a}')" style="cursor:pointer">
      <span class="gh-ico">${ico("flota",16)}</span>
      <span class="t-md truncate">${nomV(grupos[a][0].v)}</span>
      <span class="t-xs">${grupos[a].length}</span>
      <span class="gh-line"></span>
    </div>
    <div class="lista luego">${grupos[a].slice(0, verMas.has(a)?999:MAX).map(it=>tarjeta(it,false)).join("")}
    ${grupos[a].length>MAX ? `<button onclick="verMasArea('${a}')" class="ver-mas">${verMas.has(a)?'Ver menos':`Ver ${grupos[a].length-MAX} más`}</button>`:""}</div>
  `).join("");
}
const verMas = new Set();
window.verMasArea = function(a){ verMas.has(a)?verMas.delete(a):verMas.add(a); pintarMias(); };

// Marcar desde la lista con animación antes de guardar
window.marcarDesdeLista = function(id, k){
  const chk = document.getElementById(`chk-${id}-${k}`);
  const card = document.getElementById(`tc-${id}-${k}`);
  if(chk){ chk.classList.add('on','pop'); }
  if(card){ card.classList.add('done'); }
  setTimeout(()=> marcar(id, k, false), 260);
};

function pintarFinanzas(){
  pintarFinMes();
  const act = autos.filter(a=>!a.archivado);
  const costo   = act.reduce((s,a)=> s + costosDe(a).total, 0);
  const venta   = act.reduce((s,a)=> s + Number(a.precio_venta||0), 0);
  const cobrado = act.reduce((s,a)=> s + pagado(a), 0);
  const porCobrar = act.reduce((s,a)=> s + saldo(a), 0);
  // La ganancia proyectada solo cuenta carros que ya tienen precio (si no, el costo de un carro sin precio la hunde)
  const conPrecio = act.filter(a=> Number(a.precio_venta||0) > 0);
  const ganancia  = conPrecio.reduce((s,a)=> s + gananciaDe(a), 0);
  const pctCobrado = venta > 0 ? (cobrado/venta)*100 : 0;
  const margen = venta > 0 ? (ganancia/venta)*100 : 0;

  const tarjeta = (icono,label,valor,color) => `
    <div class="stat">
      <div class="ico-box">${ico(icono,16)}</div>
      <p class="num text-[22px] font-semibold mt-1" style="color:${color}">${money(valor)}</p>
      <p class="t-lbl mt-1">${label}</p>
    </div>`;

  const celda = (l,val,col) => `<div><p class="t-sm">${l}</p><p class="res-n" style="color:${col}">${money(val)}</p></div>`;
  document.getElementById('finCifras').innerHTML =
      celda("Invertido", costo, "var(--t1)") + celda("Venta proyectada", venta, "var(--t1)")
    + celda("Ya cobrado", cobrado, "var(--ok)") + celda("Por cobrar", porCobrar, "var(--warn)");

  const barra = (label,val,tot,color) => {
    const p = tot>0 ? Math.round((val/tot)*100) : 0;
    return `<div>
      <div class="flex justify-between t-xs mb-1">
        <span style="color:var(--t3)">${label}</span>
        <span style="color:${color}">${money(val)} · ${p}%</span>
      </div>
      <div class="bar"><i style="width:${p}%;background:${color}!important"></i></div>
    </div>`;
  };
  document.getElementById('finBarras').innerHTML =
      barra("Costo sobre la venta", conPrecio.reduce((s,a)=> s + costosDe(a).total, 0), venta, "var(--info)")
    + barra("Ganancia bruta proyectada", ganancia, venta, "var(--brand)")
    + barra("Cobrado hasta hoy", cobrado, venta, "var(--ok)")
    + (act.length > conPrecio.length ? `<p class="t-xs" style="color:var(--t3)">${act.length-conPrecio.length} carro${act.length-conPrecio.length>1?'s':''} sin precio de venta no entra${act.length-conPrecio.length>1?'n':''} en la ganancia ni en el costo sobre la venta.</p>` : '');

  document.getElementById('finAnillo').innerHTML = anillo(pctCobrado, 165, 12, "cobrado");
  document.getElementById('finAnilloDet').innerHTML = `
    <p class="num text-lg font-semibold" style="color:var(--ok)">${money(cobrado)}</p>
    <p class="t-xs">de ${money(venta)} proyectados</p>
    <div class="mt-3 pt-3 border-t" style="border-color:var(--line)">
      <p class="t-lbl" style="color:var(--t3)">Ganancia proyectada</p>
      <p class="num text-base font-semibold" style="color:${ganancia>=0?'var(--brand)':'var(--danger)'}">${money(ganancia)} <span class="text-[10px]">(${Math.round(margen)}% margen)</span></p>
    </div>`;

  const t = document.getElementById('finTabla');
  if(!act.length){
    t.innerHTML = `<tr><td colspan="8" class="p-14 text-center t-md" style="color:var(--t3)"><div class="flex justify-center mb-2" style="color:var(--t3)">${ico("direccion",30,1.3)}</div>No hay unidades activas.</td></tr>`;
    return;
  }
  const fc = document.getElementById('finCards');
  if(fc) fc.innerHTML = act.map(v=>{
    const vta = Number(v.precio_venta||0), cos = costosDe(v).total, cob = pagado(v), fal = saldo(v), g = vta - cos;
    const pct = vta ? Math.min(100, Math.round(cob/vta*100)) : 0;
    const nom = esc(v.vehiculo) || (v.nombreCliente ? "Encargo de "+esc(v.nombreCliente.split(" ")[0]) : "Carro por asignar");
    return `<button class="fc" onclick="abrirDetalle('${v.id}')">
      <div class="fc-cab"><div class="min-w-0"><p class="fc-n">${nom}</p><p class="fc-c">${v.nombreCliente?esc(v.nombreCliente):(v.tipoProceso==='Encargo'?'Sin cliente':'Stock · sin cliente')}</p></div>
        ${vta?`<span class="fc-g ${g<0?'neg':''}">${g>=0?'+':''}${money(g)}<small>ganancia</small></span>`:''}</div>
      ${vta ? `<div class="fc-nums"><div><small>Venta</small><b class="num">${money(vta)}</b></div><div><small>Cobrado</small><b class="num ok">${money(cob)}</b></div><div><small>Falta</small><b class="num ${fal?'wn':''}">${money(fal)}</b></div></div>
        <div class="fc-bar"><i style="width:${pct}%"></i></div><p class="fc-p">${pct}% cobrado${cos?` · costo ${money(cos)}`:''}</p>`
      : `<p class="fc-p">Precio por definir${cob?` · cobrado ${money(cob)}`:''}</p>`}
    </button>`;
  }).join("");
  t.innerHTML = act.map(v=>{
    const g = gananciaDe(v);
    return `<tr class="fin-fila border-b hover:bg-white/5 cursor-pointer" style="border-color:var(--line)" onclick="abrirDetalle('${v.id}')">
      <td data-l="Vehículo" class="p-4 font-semibold" style="color:var(--t1)">${esc(v.vehiculo)||"Por asignar"}</td>
      <td data-l="Cliente" class="p-4" style="color:var(--cyan)">${esc(v.nombreCliente)||"—"}</td>
      <td data-l="Costo" class="p-4 text-right num">${money(costosDe(v).total)}</td>
      <td data-l="Venta" class="p-4 text-right num" style="color:var(--info)">${Number(v.precio_venta||0)?money(v.precio_venta):'—'}</td>
      <td data-l="Cobrado" class="p-4 text-right num" style="color:var(--ok)">${money(pagado(v))}</td>
      <td data-l="Saldo" class="p-4 text-right num" style="color:var(--warn)">${money(saldo(v))}</td>
      <td data-l="Ganancia" class="p-4 text-right num font-semibold" style="color:${!Number(v.precio_venta||0)?'var(--t3)':g>=0?'var(--brand)':'var(--danger)'}">${Number(v.precio_venta||0)?money(g):'Sin precio'}</td>
      <td data-l="Avance" class="p-4 text-center num font-semibold" style="color:var(--cyan)">${progreso(v)}%</td>
    </tr>`;
  }).join("");
}

function pintarArchivo(){
  const pp = document.getElementById('papelera');
  if(pp){ pp.classList.toggle('hidden', !yo?.admin || !papelera.length);
    pp.innerHTML = !yo?.admin || !papelera.length ? '' : `<div class="pap-cab"><span>${ico("basura",16,1.8)}</span><div><p class="t-md">Papelera</p><p class="t-xs">${papelera.length} carro${papelera.length>1?'s':''}. Solo los admin la ven.</p></div></div>
      ${papelera.map(v=>`<div class="pap-f"><div class="min-w-0 flex-1"><p class="pap-n">${esc(v.vehiculo)||(v.nombreCliente?'Encargo de '+esc(v.nombreCliente.split(' ')[0]):'Sin nombre')}</p>
        <p class="t-xs">Enviado por ${esc(nombreU(v.eliminadoPor||''))} · ${fch(ms_(v.eliminadoFecha))}</p></div>
        <button class="btn-g px-3 py-2" onclick="restaurar('${v.id}')">Recuperar</button>
        <button class="pe-ib" title="Borrar para siempre" style="color:var(--danger)" onclick="borrarDefinitivo('${v.id}')">${ico("basura",15,1.8)}</button></div>`).join('')}`; }
  const t = document.getElementById('tArch');
  const ls = autos.filter(a=>a.archivado);
  if(!ls.length){ t.innerHTML = `<tr><td colspan="7" class="p-14 text-center t-md" style="color:var(--t3)"><div class="flex justify-center mb-2" style="color:var(--t3)">${ico("archivo",30,1.3)}</div>Nada archivado todavía.</td></tr>`; return; }
  t.innerHTML = ls.map(v=>`<tr class="fin-fila arch-fila border-b hover:bg-white/5" style="border-color:var(--line)">
    <td data-l="Fecha" class="p-4 t-xs" style="color:var(--t3)">${v.fecha_registro? fch(v.fecha_registro):"—"}</td>
    <td data-l="Vehículo" class="p-4 font-semibold" style="color:var(--t1)">${esc(v.vehiculo)||"—"}</td>
    <td data-l="Cliente" class="p-4" style="color:var(--cyan)">${esc(v.nombreCliente)||"—"}</td>
    <td data-l="VIN" class="p-4 t-xs" style="color:var(--t3)">${esc(v.vin)}</td>
    <td data-l="Avance" class="p-4 text-center num font-semibold" style="color:var(--cyan)">${progreso(v)}%</td>
    <td data-l="${verFin()?'Costo / Venta':'Venta'}" class="p-4 text-right num font-semibold">${verFin()?money(costoCompra(v))+' / ':''}<span style="color:var(--brand)">${money(v.precio_venta)}</span></td>
    <td data-l="" class="p-4 text-right whitespace-nowrap">
      <button onclick="archivar('${v.id}',false)" class="btn-g px-2.5 py-1.5 rounded-lg">Reactivar</button>
      ${yo?.admin ? `<button onclick="eliminar('${v.id}')" class="btn-g px-2.5 py-1.5 rounded-lg ml-1.5"
           style="color:var(--danger);border-color:rgba(255,69,58,.3)" title="Mandar a la papelera">${ico("basura",14)}</button>`:""}
    </td>
  </tr>`).join("");
}

function pintarUsers(){
  const c = document.getElementById('users'); if(!c || !yo?.admin) return;
  const todas = [...T_ENC, ...T_STK];
  c.innerHTML = Object.keys(EQUIPO).map(u=>{
    const d = usersData[u] || { nombre:EQUIPO[u].nombre, admin:EQUIPO[u].admin, areas:[] };
    const creado = !!usersData[u], areas = d.areas||[];
    const porNombre = todas.filter(t=>(t.personas||[]).includes(u)).length;
    const tg = !!d.telegram;
    return `<div class="pp">
      <div class="pp-cab">
        <span class="pp-av${d.admin?' adm':''}">${esc((d.nombre||u).charAt(0).toUpperCase())}</span>
        <div class="min-w-0 flex-1">
          <p class="pp-n">${esc(d.nombre)}${u===yo.usuario?' <span class="t-xs">(tú)</span>':''}</p>
          <p class="pp-s">${d.admin?'<b>Admin</b> · ve y edita todo':`${areas.length} área${areas.length===1?'':'s'}`}${porNombre?` · ${porNombre} tarea${porNombre===1?'':'s'} a su nombre`:''}</p>
        </div>
        <div class="pp-est">
          ${accesosMap[u] ? `<span class="pp-g">Google ✓</span>` : `<button class="pp-cta" onclick="ponerCorreo('${u}')">Correo de Google</button>`}
          ${!usersData[u] ? `<button class="pp-lnk" onclick="crearCuenta('${u}')">o crear con contraseña</button>` : (u!==yo.usuario ? `<button class="pp-lnk" onclick="reiniciarClave('${u}')">Reiniciar contraseña</button>` : '')}
          <span class="pp-dot ${creado?'ok':''}"></span>${creado?(accesosMap[u]?'Activo':(d.debeCambiar?'Clave temporal':'Activo')):'Sin cuenta'}
          <span class="pp-tg ${tg?'ok':''}" title="${tg?'Recibe avisos por Telegram':'No ha vinculado Telegram'}">Telegram ${tg?'✓':'—'}</span>
        </div>
      </div>
      ${d.admin ? '' : `<p class="pp-lbl">Permisos</p><div class="pp-perms">
        ${[['crear','Agregar y editar carros','También el precio de venta'],['cobros','Ver y registrar cobros','Lo que paga y debe cada cliente'],['verFin','Ver finanzas','Costos, ganancias y panel']].map(([c,n,ds])=>{
          const on = !!d[c], auto = c==='cobros' && !on && (d.verFin || (d.areas||[]).includes('finanzas'));
          return `<label class="pp-crear${auto?' auto':''}"><input type="checkbox" ${on||auto?'checked':''} ${auto?'disabled':''} onchange="togPerm('${u}','${c}',this.checked)"><span class="pe-sw-b"></span><span><b>${n}</b><small>${auto?'Incluido por '+(d.verFin?'Finanzas':'su área Finanzas y pagos'):ds}</small></span></label>`; }).join('')}
      </div>`}
      <p class="pp-lbl">Áreas · qué tareas le tocan</p>
      <div class="pp-areas">${AREAS.map(a=>{ const on = areas.includes(a.k);
        return `<button type="button" class="pp-a${on?' on':''}" onclick="togArea('${u}','${a.k}',${!on})" aria-pressed="${on}">${areaI(a.k,14)}<span>${esc(a.n)}</span></button>`; }).join('')}</div>
    </div>`;
  }).join("");
}

/* ════════ DETALLE ════════ */
/* ── Detalle: siguiente paso + fases plegables ── */
const faseOpen = {};
window.faseTog = function(id, fi, abierta){ (faseOpen[id] ||= {})[fi] = abierta; };
window.irATarea = function(id, k){
  const v = autos.find(a=>a.id===id); if(!v) return;
  const t = defT(v).find(x=>x.k===k); if(!t) return;
  (faseOpen[id] ||= {})[t.f] = true;
  abrirDetalle(id, true);
  setTimeout(()=>{ const e=document.getElementById('tk-'+k); if(!e) return;
    e.scrollIntoView({behavior:'smooth', block:'center'}); e.classList.add('flash');
    setTimeout(()=>e.classList.remove('flash'), 1600); }, 60);
};
function heroSiguiente(v){
  const ls = tareasDe(v);
  const pend = ls.filter(t=>!tareaOk(v,t));
  const pct = progreso(v);
  const barra = `<div class="hero-bar"><i style="width:${pct}%"></i></div>`;
  if(!pend.length){
    return `<div class="hero-sig hero-ok">
      <div class="hero-ico" style="background:var(--ok);color:#04150a">${ico("ok",20,2.4)}</div>
      <div class="flex-1 min-w-0">
        <p class="t-lbl" style="color:var(--ok)">Proceso completo</p>
        <p class="hero-t">Todo listo con esta unidad</p>
        <p class="t-sm mt-1">Ya puedes archivarla para que no aparezca en la flota.</p>
      </div>
      ${!v.archivado?`<button onclick="archivar('${v.id}',true)" class="btn-p px-4 py-2.5 flex-shrink-0">Archivar</button>`:""}
    </div>`;
  }
  const act = pasos(v), mia = x => esMia(x) && !(x.multi && resp(x).length && miMarca(v,x));
  const t = act.find(mia) || act[0] || pend[0];
  const paso = ls.indexOf(t) + 1;
  const otros = act.filter(x=>x!==t), sigue = pend.find(x=> x!==t && !otros.includes(x));
  const req = t.multi ? resp(t) : [];
  const meToca = t.multi && req.length ? (req.includes(yo.usuario) && !miMarca(v,t)) : esMia(t);
  const veh = esc(v.vehiculo).replace(/'/g,""), tt = esc(t.t).replace(/'/g,"");
  let accion;
  if(meToca){
    if(t.multi && req.length) accion = `<button onclick="marcarMulti('${v.id}','${t.k}',false)" class="btn-p btn-lg">${ico("ok",16,2.4)} Marcar mi parte</button>`;
    else if(t.foto)            accion = `<button onclick="irATarea('${v.id}','${t.k}')" class="btn-p btn-lg">${ico("foto",16,2)} Subir comprobante</button>`;
    else                       accion = `<button onclick="marcar('${v.id}','${t.k}',false)" class="btn-p btn-lg">${ico("ok",16,2.4)} Marcar como hecha</button>`;
  } else {
    accion = `<button onclick="avisarWhats('${t.k}','${tt}','${veh}','${esc(v.vin)}')" class="btn-g btn-lg">${ico("chat",16)} Recordar a ${esc(quienes(t))}</button>`;
  }
  const mias = pendientesMias(v);
  const otraMia = !meToca && mias.length ? mias[0] : null;
  const multiInfo = t.multi && req.length ? ` · ${req.filter(u=>(v.tareas?.[t.k]?.marcas||{})[u]).length} de ${req.length} marcaron` : "";
  return `<div class="hero-sig cta-web suave">
    <div class="blob b1" aria-hidden="true"></div><div class="blob b2" aria-hidden="true"></div>
    ${ruta(v,true)}
    ${barraRepara(v)}
    <div class="hero-div"></div>
    <div class="flex items-center justify-between gap-2">
      <p class="ceja" style="margin:0">Siguiente paso</p>
      <span class="t-xs num">${paso ? `Paso ${paso} de ${ls.length}` : `Cada ${cadaDias(t)===1?'día':cadaDias(t)+' días'}`}</span>
    </div>
    <p class="hero-t mt-2">${esc(t.t)}</p>
    ${t.d?`<p class="t-sm mt-1.5" style="line-height:1.5">${esc(t.d)}</p>`:""}
    <div class="flex items-center gap-2 mt-3 flex-wrap">
      <span class="chip chip-gr">${areaI(t.a,13)} ${esc(areaN(t.a))}</span>
      <span class="t-xs">${meToca?'Te toca a ti':'Le toca a '+esc(quienes(t))}${multiInfo}</span>
    </div>
    <div class="flex items-center gap-2 mt-4 flex-wrap">
      ${accion}
      ${otros.length?`<span class="t-xs ml-1">También en curso: ${otros.map(x=>`<a href="#" onclick="event.preventDefault();irATarea('${v.id}','${x.k}')" style="color:var(--t1);text-decoration:underline;text-underline-offset:3px">${esc(x.t)}</a>`).join(' · ')}</span>`:(sigue?`<span class="t-xs ml-1">Después: ${esc(sigue.t)}</span>`:"")}
    </div>
    ${otraMia?`<button onclick="irATarea('${v.id}','${otraMia.k}')" class="hero-mia">
        <span class="flex-1 min-w-0 text-left"><span class="t-lbl block">Lo tuyo en esta unidad</span>
        <span class="t-sm block truncate" style="color:var(--t1)">${esc(otraMia.t)}</span></span>
        <span class="t-xs">${mias.length>1?`+${mias.length-1} más`:''}</span>${ico("flecha",14,1.8)}</button>`:""}
  </div>`;
}

window.abrirDetalle = function(id, silencioso){
  const v = autos.find(a=>a.id===id); if(!v){ cerrar(); return; }
  abiertoId = id;
  const m = document.getElementById('modal');
  m.className = "modal-bg" + (silencioso ? "" : " modal-anim");
  const fases = defF(v), p = progreso(v), enc = v.tipoProceso==="Encargo";

  const fAct = faseActual(v);
  let bloques = fases.map((fn,fi)=>{
    const ts = defT(v).filter(t=>t.f===fi);
    const req_ = ts.filter(t=>!t.opc && !t.repetible), hechas_ = req_.filter(t=>tareaOk(v,t)).length;
    const estado = hechas_===req_.length ? 'lista' : ((fi===fAct || activos(v).some(t=>t.f===fi)) ? 'actual' : (fi<fAct ? 'atras' : 'luego'));
    const abierta = (faseOpen[v.id] && faseOpen[v.id][fi]!==undefined) ? faseOpen[v.id][fi] : fi===fAct;
    const etiqueta = {lista:'Completa', actual:'En curso', atras:'Pendientes atrasadas', luego:'Más adelante'}[estado];
    return `<details class="fase fase-${estado}" ${abierta?'open':''} ontoggle="faseTog('${v.id}',${fi},this.open)">
      <summary>
        <span class="fase-dot">${estado==='lista'?ico("ok",12,2.6):(fi+1)}</span>
        <span class="flex-1 min-w-0">
          <span class="fase-n">${esc(fn.replace(/^\d+\s*·\s*/,''))}</span>
          <span class="fase-s">${etiqueta} · ${hechas_} de ${req_.length}</span>
        </span>
        <span class="fase-bar"><i style="width:${req_.length?Math.round(hechas_/req_.length*100):0}%"></i></span>
        <span class="fase-chev">${ico("flecha",14,1.8)}</span>
      </summary>
      <div class="fase-body">` + ts.map(t=>{
      const st = v.tareas?.[t.k], ok = tareaOk(v,t), can = puedeT(t);
      const req = t.multi ? resp(t) : [];

      // ── Tarea con check individual por persona (marketing) ──
      if(t.multi && req.length){
        const marcas = st?.marcas || {};
        const listos = req.filter(u=>marcas[u]).length;
        const filas = req.map(u=>{
          const hecho = !!marcas[u], soyYo = u===yo.usuario;
          return `<div class="flex items-center gap-2 py-1">
            <div class="tbox ${hecho?'on':''} ${soyYo?'':'lock'}" style="width:17px;height:17px;font-size:10px"
              ${soyYo?`onclick="marcarMulti('${v.id}','${t.k}',${hecho})"`:'title="Solo esta persona puede marcar su parte"'}>${hecho?ico("ok",11,2.6):''}</div>
            <span class="t-xs ${hecho?'':'opacity-70'}" style="color:${hecho?'var(--ok)':'var(--txt-soft)'}">
              ${esc(usersData[u]?.nombre||u)}${soyYo?' (tú)':''}${hecho&&marcas[u]?` · ${fch(marcas[u])}`:''}
            </span></div>`;
        }).join("");
        if(ok) return `<div id="tk-${t.k}" class="tarea-ok">
          <div class="tbox on">${ico("ok",11,2.6)}</div>
          <span class="flex-1 min-w-0 truncate">${esc(t.t)}</span>
          <span class="t-xs flex-shrink-0">${listos}/${req.length} marcaron</span></div>`;
        return `<div id="tk-${t.k}" class="tarea" style="flex-direction:column;align-items:stretch;gap:6px">
          <div class="flex items-start gap-2">
            <span class="text-sm mt-0.5">${ok?ico("ok",15,2):ico("equipo",15)}</span>
            <div class="flex-1 min-w-0">
              <p class="text-[13px] font-bold leading-snug ${ok?'line-through opacity-70':''}">${esc(t.t)}</p>
              ${t.d?`<p class="text-[10px] mt-0.5 leading-snug" style="color:var(--t3)">${esc(t.d)}</p>`:""}
            </div>
            <span class="chip ${ok?'chip-ok':'chip-wn'} flex-shrink-0">${listos}/${req.length}</span>
          </div>
          <div class="pl-6 pt-1 border-t" style="border-color:var(--line)">${filas}</div>
          ${!ok?`<div class="pl-6"><button onclick="avisarWhats('${t.k}','${esc(t.t).replace(/'/g,"")}','${esc(v.vehiculo).replace(/'/g,"")}','${esc(v.vin)}')"
             class="btn-g px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">${ico("chat",13)} Recordar a los que faltan</button></div>`:""}
        </div>`;
      }

      // ── Tarea normal ──
      const fotos = st?.fotos || [];
      const bloqueFotos = t.foto ? `
        <div class="mt-2 pt-2 border-t" style="border-color:var(--line)">
          <div class="flex items-center gap-2 mb-1.5">
            <span class="chip ${fotos.length?'chip-ok':'chip-wn'}">${fotos.length?`${fotos.length} comprobante${fotos.length>1?'s':''}`:'sin comprobante'}</span>
            ${st?.sinComprobante?`<span class="t-xs" style="color:var(--warn)">${esc(st.sinComprobante)}</span>`:""}
          </div>
          ${fotos.length?`<div class="flex flex-wrap gap-1.5 mb-2">${fotos.map((f,i)=>`
            <span class="mini-f">
              <button type="button" onclick="verFoto('${f.fid||''}','${f.fid?'':esc(f.url||'')}')" class="mini-b" title="${esc(f.nombre||'foto')}">${f.mini?`<img src="${f.mini}" alt="">`:`<span>${f.tipo==='pdf'?'PDF':ico("foto",14)}</span>`}</button>
              ${can?`<button onclick="borrarFoto('${v.id}','${t.k}',${i})" class="t-xs" style="color:var(--danger)" title="Quitar">${ico("cerrar",11,2)}</button>`:""}
            </span>`).join("")}</div>`:""}
          ${can?`<div class="flex gap-1.5 items-center">
            <label class="file-btn flex-1 min-w-0"><input type="file" id="f-${t.k}" accept="image/*,application/pdf" onchange="this.parentNode.querySelector('b').innerText=(this.files[0]?.name||'Elegir archivo')"><span>${ico("foto",13)}</span><b>Elegir archivo</b></label>
            <button onclick="subirFoto('${v.id}','${t.k}')" class="btn-g px-2.5 py-1.5 rounded-lg flex-shrink-0">Subir</button>
          </div>`:""}
        </div>` : "";

      if(ok){
        const nf = (st?.fotos||[]).length;
        return `<div id="tk-${t.k}" class="tarea-ok">
          <div class="tbox on" ${can?`onclick="marcar('${v.id}','${t.k}',true)" title="Reabrir"`:''}>${ico("ok",11,2.6)}</div>
          <span class="flex-1 min-w-0 truncate">${esc(t.t)}</span>
          ${nf?`<button type="button" class="t-xs flex items-center gap-1" style="color:var(--cyan)" onclick="event.stopPropagation();verFoto('${st.fotos[0].fid||''}','${st.fotos[0].fid?'':esc(st.fotos[0].url||'')}')">${ico("clip",12)}${nf>1?nf:''}</button>`:""}
          ${esGasto(t) && verFin() ? `<button class="monto-chip ${tieneMonto(montoDe(v,t.k))?'':'falta'}" ${can?`onclick="ponMonto('${v.id}','${t.k}')"`:'disabled'}>${tieneMonto(montoDe(v,t.k))?money(montoDe(v,t.k)):'+ monto'}</button>` : ''}
          <span class="t-xs flex-shrink-0">${st?.por?esc(usersData[st.por]?.nombre||st.por)+' · ':''}${fch(st?.fecha)}</span>
        </div>`;
      }
      return `<div id="tk-${t.k}" class="tarea ${ok?'hecha':''} ${!can?'bloq':''}" ${t.foto?'style="flex-direction:column;align-items:stretch;gap:0"':''}>
        <div class="flex items-start gap-2.5 w-full">
          <div class="tbox ${ok?'on':''} ${!can?'lock':''}" ${can?`onclick="marcar('${v.id}','${t.k}',${ok})"`:'title="No tienes esta área habilitada"'}>${ok?ico("ok",12,2.6):(can?'':ico("candado",11,1.8))}</div>
          <div class="flex-1 min-w-0">
            <p class="text-[13px] font-bold leading-snug ${ok?'line-through opacity-70':''}">${esc(t.t)}${t.opc?' <span class="t-xs">(opcional)</span>':''}${t.foto?' <span class="chip chip-wn" style="vertical-align:middle">comprobante</span>':''}</p>
            ${t.d?`<p class="text-[10px] mt-0.5 leading-snug" style="color:var(--t3)">${esc(t.d)}</p>`:""}
            <div class="flex flex-wrap items-center gap-2 mt-1.5">
              <span class="chip chip-gr">${areaI(t.a)} ${esc(areaN(t.a))}</span>
              ${ok && st?.por ? `<span class="t-xs" style="color:var(--ok)">${esc(usersData[st.por]?.nombre||st.por)} · ${fch(st.fecha)}</span>`
                            : `<span class="t-xs">→ ${esc(quienes(t))}</span>`}
            </div>
          </div>
          ${!ok ? `<button onclick="avisarWhats('${t.k}','${esc(t.t).replace(/'/g,"")}','${esc(v.vehiculo).replace(/'/g,"")}','${esc(v.vin)}')"
              class="btn-g text-xs px-2 py-1.5 rounded-lg flex-shrink-0" title="Recordar por WhatsApp">${ico("chat",14)}</button>`:""}
        </div>
        ${bloqueFotos}
      </div>`;
    }).join("") + `</div></details>`;
  }).join("");

  const abonos = (v.abonos||[]).map((a,i)=>`<div class="flex justify-between items-center t-sm py-1.5 border-b" style="border-color:var(--line)">
      <span style="color:var(--t3)">${[fch(a.fecha), esc(usersData[a.por]?.nombre||a.por||""), esc(a.nota||"")].filter(Boolean).join(" · ")}</span>
      <span class="flex items-center gap-2"><b style="color:var(--ok)">${money(a.monto)}</b>${verCobros()?`<button class="btn-g px-2 py-1 text-[11px]" title="Cambiar o borrar este abono" onclick="editAbono('${v.id}',${i})">Editar</button>`:''}</span></div>`).join("") ||
    `<p class="text-[11px] py-2" style="color:var(--t3)">Sin abonos registrados.</p>`;

  // ── Panel editable: asignar carro (encargo) o asignar cliente (stock) ──
  const sinCarro   = !v.vehiculo;
  const sinCliente = !v.nombreCliente;
  const opcPlat = p => ["Copart","IAAI","ADESA","Manheim","Otro"].map(x=>`<option ${p===x?'selected':''}>${x}</option>`).join("");
  const camposCarro = `
      <div class="rejilla">
        <div class="campo col-2"><label for="edVeh">Año, marca y modelo</label><input id="edVeh" class="inp" value="${esc(v.vehiculo)}" placeholder="2019 Toyota Corolla"></div>
        <div class="campo"><label for="edVin">VIN o lote</label><input id="edVin" class="inp" value="${esc(v.vin)}" style="text-transform:uppercase" autocomplete="off"></div>
        <div class="campo"><label for="edPlat">Subasta</label><select id="edPlat" class="inp">${opcPlat(v.plataforma||"Copart")}</select></div>
        ${verFin()?`<div class="campo"><label for="edCosto">Costo de compra ($)</label><input id="edCosto" type="number" inputmode="decimal" class="inp" value="${costoCompra(v)||""}" placeholder="0"></div>`:''}
        <div class="campo"><label for="edVenta">Precio de venta ($)</label><input id="edVenta" type="number" inputmode="decimal" class="inp" value="${Number(v.precio_venta||0)||""}" placeholder="0"></div>
      </div>`;
  const camposCli = `
      <div class="rejilla">
        <div class="campo"><label for="edCli">Nombre del cliente</label><input id="edCli" class="inp" value="${esc(v.nombreCliente)}"></div>
        <div class="campo"><label for="edTel">Teléfono</label><input id="edTel" class="inp" inputmode="tel" value="${esc(v.telefonoCliente)}" placeholder="7777-7777"></div>
        <div class="campo col-2"><label for="edDeseo">Qué busca y presupuesto</label><input id="edDeseo" class="inp" value="${esc(v.deseoCliente)}"></div>
      </div>`;
  let panelDatos = "";
  if(editando){
    const modo = sinCarro ? "carro" : (sinCliente && !enc ? "cliente" : "todo");
    panelDatos = `<div class="editor-web">
      <div class="editor-h">
        <div><p class="t-md">${modo==="carro" ? "Asignar el carro ganado" : modo==="cliente" ? "Asignar el cliente" : "Editar datos de la unidad"}</p>
          <p class="t-xs mt-1">${modo==="carro" ? (v.deseoCliente ? "El cliente busca: "+esc(v.deseoCliente) : "Llena los datos del carro que se ganó en subasta.") : modo==="cliente" ? "Datos de la persona que compró este carro." : "Cambia lo que necesites y guarda."}</p></div>
      </div>
      ${modo==="carro" ? camposCarro : modo==="cliente" ? camposCli : `<p class="bloque-t">Vehículo</p>${camposCarro}<p class="bloque-t mt-2">Cliente</p>${camposCli}`}
      <div class="flex gap-2 flex-wrap">
        <button onclick="guardarDatos('${v.id}')" class="btn-p px-5 py-2.5">${modo==="carro" ? "Asignar carro" : modo==="cliente" ? "Asignar cliente" : "Guardar cambios"}</button>
        <button onclick="toggleEditar()" class="btn-g px-4 py-2.5">Cancelar</button>
      </div>
    </div>`;
  } else if(sinCarro || (sinCliente && !enc)){
    panelDatos = `<div class="falta-web">
      <span class="falta-ico">${sinCarro?ico("buscar",20):ico("usuario",20)}</span>
      <div class="flex-1 min-w-0">
        <p class="t-md">${sinCarro?'Todavía sin carro':'Todavía sin cliente'}</p>
        <p class="t-sm mt-0.5">${sinCarro ? (v.deseoCliente ? "Busca: "+esc(v.deseoCliente) : "Cuando se gane en subasta, asígnale el carro.") : "Cuando lo vendas, agrega aquí al cliente."}</p>
      </div>
      ${puedeCrear()?`<button onclick="toggleEditar()" class="btn-p px-4 py-2.5 flex-shrink-0">${sinCarro?'Asignar carro':'Asignar cliente'}</button>`:''}
    </div>`;
  }

  const plegAbiertos = [...m.querySelectorAll('details.plegable[open] > summary > .flex-1')].map(x=>x.textContent);
  m.innerHTML = `<div class="glass rounded-3xl w-full max-w-2xl my-4 relative det-box" onclick="event.stopPropagation()">
    
    <div class="p-6 border-b flex justify-between items-start gap-3 sticky top-0 rounded-t-3xl z-10" style="border-color:var(--line);background:var(--panel-hi)">
      <div class="min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <h2 class="font-display text-xl font-bold truncate" style="color:var(--t1)">${esc(v.vehiculo) || (v.nombreCliente ? "Encargo de "+esc(v.nombreCliente.split(" ")[0]) : "Unidad sin datos")}</h2>
          ${pillEstado(v)}<span class="estado e-neutro">${enc?'Encargo':'Stock'}</span>
        </div>
        <div class="det-info">
          ${v.nombreCliente?`<span class="di">${ico("usuario",13)}<b>${esc(v.nombreCliente)}</b>${v.telefonoCliente?`<a class="di-wa" href="https://wa.me/${(()=>{const n=String(v.telefonoCliente||'').replace(/\D/g,''); return n.length===8?'503'+n:n;})()}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${esc(v.telefonoCliente)}</a>`:''}</span>`:''}
          ${v.vehiculo?`<span class="di">${ico("compras",13)}${esc(v.plataforma||'Subasta')}</span>${v.vin?`<span class="di mono">${esc(v.vin)}</span>`:''}`
                      :`<span class="di">${ico("buscar",13)}${v.deseoCliente?'Busca '+esc(v.deseoCliente):'Sin vehículo asignado'}</span>`}
        </div>
      </div>
      <div class="flex gap-1.5 flex-shrink-0">
        ${puedeCrear()?`<button onclick="toggleEditar()" class="btn-g px-2.5 py-2 rounded-lg" title="Editar datos">${ico("editar",15)}</button>`:''}
        <button onclick="cerrar()" class="btn-g px-2.5 py-2 rounded-lg" title="Cerrar">${ico("cerrar",15)}</button>
      </div>
    </div>

    <div class="p-6 det-grid"><div class="det-der det-der-a"><div class="det-der-top">
      ${(v.vehiculo || v.portada || v.foto) ? `<div class="det-cover">${portada(v)}<div class="vc-sombra"></div>
        <div class="det-foto-acc">
          <label class="det-foto-btn">${ico("foto",15,2)} ${(v.portada||v.foto)?'Cambiar foto':'Agregar foto'}<input type="file" accept="image/*" class="hidden" onchange="subirPortada('${v.id}',this)"></label>
          ${(v.portada||v.foto)?`<button class="det-foto-btn" onclick="quitarPortada('${v.id}')">Quitar</button>`:''}
        </div></div>` : ''}
      ${chipsFecha(v) ? `<div class="det-fx">${chipsFecha(v)}<span class="t-xs">Último avance: ${fch(ultimoAvance(v))||'—'}</span></div>` : ''}
      </div></div><div class="det-izq">
      ${panelDatos ? `<div class="o3">${panelDatos}</div>` : ''}
      <div class="o4">${heroSiguiente(v)}</div>
      <div class="o10">
        <p class="t-lbl mb-2.5">Proceso completo</p>
        <div class="space-y-2">${bloques}</div>
      </div>
      </div><div class="det-der">
      ${v.vehiculo ? `<details class="plegable o5">
        <summary><span class="flex-1">Llegada estimada</span><span class="t-xs">${v.eta ? (etaInfo(v)?.txt || 'ETA '+esc(v.eta)) : 'sin fecha'}</span><span class="fase-chev">${ico("flecha",14,1.8)}</span></summary>
        <div class="pt-3">${puedeLogistica() ? `<div class="rejilla">
            <div class="campo"><label for="lgEta">Llegada estimada (ETA)</label><input id="lgEta" type="date" class="inp" value="${esc(v.eta||'')}"></div>
          </div><button onclick="guardarLogistica('${v.id}')" class="btn-p px-4 py-2.5 mt-3">Guardar fecha</button>`
          : `<p class="t-sm">${v.eta?'Llegada estimada: '+esc(etaInfo(v)?.f||v.eta):'Sin fecha de llegada.'}</p>`}</div>
      </details>` : ''}
      ${verFin() && v.vehiculo ? (()=>{ const c = costosDe(v), vta = Number(v.precio_venta||0), gr = vta - c.total;
        return `<details class="plegable o6">
        <summary><span class="flex-1">Costo real del carro</span><span class="t-xs">${cotDe(v)?`estimado ${money(cotDe(v).costoTotal)} · real `:''}${money(c.total)}${vta?` · ganancia <b style="color:${gr>=0?'var(--brand-light)':'var(--danger)'}">${money(gr)}</b>`:''}</span><span class="fase-chev">${ico("flecha",14,1.8)}</span></summary>
        <div class="pt-3">
          <div class="costos">${c.items.map(x=>`<div class="co-f"><span class="flex-1 min-w-0 truncate">${esc(x.n)}${x.est?' <em class="t-xs">(precio de compra)</em>':''}</span><b class="num">${money(x.m)}</b>${x.i!=null?`<button class="pe-ib" title="Quitar" onclick="quitarGasto('${v.id}',${x.i})">${ico("cerrar",12,2)}</button>`:'<span class="co-sp"></span>'}</div>`).join('') || '<p class="t-xs py-2">Todavía no hay costos registrados.</p>'}
            <div class="co-f co-t"><span class="flex-1">Costo real</span><b class="num">${money(c.total)}</b><span class="co-sp"></span></div>
            ${vta?`<div class="co-f"><span class="flex-1">Ganancia real</span><b class="num" style="color:${gr>=0?'var(--brand-light)':'var(--danger)'}">${money(gr)}</b><span class="co-sp"></span></div>`:''}
          </div>
          ${cotDe(v) ? (()=>{ const ct = cotDe(v), dif = c.total - Number(ct.costoTotal||0);
            return `<div class="cot-cmp">
              <p class="lbl">Lo que estimó la calculadora <span class="t-xs">· ${fch(ms_(ct.fecha))}</span></p>
              <div class="costos">${(ct.partidas||[]).map(x=>`<div class="co-f"><span class="flex-1 min-w-0 truncate">${esc(x.n)}</span><b class="num">${money(x.m)}</b><span class="co-sp"></span></div>`).join('')}
                <div class="co-f co-t"><span class="flex-1">Costo estimado</span><b class="num">${money(ct.costoTotal)}</b><span class="co-sp"></span></div>
                <div class="co-f"><span class="flex-1">${dif>0?'Ya se pasó de lo estimado':'Queda por gastar (según lo estimado)'}</span><b class="num" style="color:${dif>0?'var(--danger)':'var(--t1)'}">${dif>0?'+'+money(dif):money(-dif)}</b><span class="co-sp"></span></div>
              </div>
              <p class="t-xs mt-1">El costo real se completa conforme se pagan subasta, naviera y aduana.</p>
            </div>`; })() : ''}
          ${c.faltan?`<p class="t-xs mt-2" style="color:var(--warn)">${c.faltan} pago${c.faltan>1?'s':''} ya hecho${c.faltan>1?'s':''} sin monto. Ponlo en la tarea (botón “+ monto”).</p>`:''}
          <div class="flex gap-2 flex-wrap mt-3">
            <input id="gaCon" class="inp flex-1 min-w-[140px]" placeholder="Otro gasto (grúa, trámite…)">
            <input id="gaMon" type="number" inputmode="decimal" class="inp" style="width:120px" placeholder="$ monto">
            <button onclick="addGasto('${v.id}')" class="btn-g px-4 py-2">Agregar</button>
          </div>
        </div>
      </details>`; })() : ''}

      ${verCobros() ? `      <div class="o7 det-din"><div class="dinero">
        <div><p class="t-lbl">Cobrado</p><p class="num text-[17px] font-semibold mt-0.5" style="color:var(--ok)">${money(pagado(v))}</p></div>
        ${Number(v.precio_venta||0) ? `
        <div><p class="t-lbl">Falta cobrar</p><p class="num text-[17px] font-semibold mt-0.5" style="color:${saldo(v)>0?'var(--warn)':'var(--t2)'}">${money(saldo(v))}</p></div>
        ${verFin()?`<div><p class="t-lbl">Ganancia</p><p class="num text-[17px] font-semibold mt-0.5" style="color:${gananciaDe(v)>=0?'var(--brand-light)':'var(--danger)'}">${money(gananciaDe(v))}</p></div>`:''}`
        : `<div style="grid-column:span 2"><p class="t-lbl">Precio de venta</p><p class="t-sm mt-1" style="color:var(--t2)">Por definir · se pone al asignar el carro</p></div>`}
      </div>

      <details class="plegable">
        <summary><span class="flex-1">${verFin()?'Pagos, costo y precio':'Pagos y precio'}</span><span class="t-xs">${(v.abonos||[]).length} abono${(v.abonos||[]).length===1?'':'s'}</span><span class="fase-chev">${ico("flecha",14,1.8)}</span></summary>
        <div class="pt-3 space-y-3">
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            ${verFin()?`<div class="deep rounded-xl p-3"><p class="t-lbl">Costo</p><p class="num text-base font-semibold mt-1">${money(costoCompra(v))}</p></div>`:''}
            <div class="deep rounded-xl p-3"><p class="t-lbl">Precio venta</p>
              ${puedeCrear()?`<div class="campo-num mt-1"><span>$</span><input type="number" value="${Number(v.precio_venta||0)}" onchange="setVenta('${v.id}',this.value)" class="num"></div>`:`<p class="num text-base font-semibold mt-1">${money(v.precio_venta)}</p>`}</div>
            <div class="deep rounded-xl p-3"><p class="t-lbl">Registrada</p><p class="t-sm mt-1.5" style="color:var(--t1)">${fch(v.fecha_registro)||"—"}</p></div>
          </div>
          <div>${abonos}</div>
          ${verCobros() ? `<div class="flex gap-2 flex-wrap">
            <input type="number" id="abMonto" placeholder="Monto $" class="inp flex-1 min-w-[110px] px-3 py-2 rounded-xl text-xs">
            <input type="text" id="abNota" placeholder="Nota (opcional)" class="inp flex-1 min-w-[140px] px-3 py-2 rounded-xl text-xs">
            <button onclick="addAbono('${v.id}')" class="btn-p px-4 py-2">Abonar</button>
          </div>` : `<p class="t-xs">No tienes permiso para registrar cobros.</p>`}
        </div>
      </details></div>` : (Number(v.precio_venta||0) ? `<div class="dinero o7"><div><p class="t-lbl">Precio de venta</p><p class="num text-[17px] font-semibold mt-0.5">${money(v.precio_venta)}</p></div></div>` : '')}

      ${yo?.admin || verFin() ? `<details class="plegable o9" ontoggle="if(this.open) cargarHistorial('${v.id}')">
        <summary><span class="flex-1">Historial de cambios</span><span class="t-xs">quién hizo qué</span><span class="fase-chev">${ico("flecha",14,1.8)}</span></summary>
        <div class="pt-2"><div id="hist-${v.id}" class="hist"><p class="t-xs py-2">Cargando…</p></div></div>
      </details>` : ''}
      <div class="det-acc">
        ${v.archivado ? `<button onclick="archivar('${v.id}',false)" class="btn-g px-4 py-2.5 rounded-xl flex items-center gap-2">${ico("flecha",14)} Reactivar</button>`
                      : `<button onclick="archivar('${v.id}',true)" class="btn-g px-4 py-2.5 rounded-xl flex items-center gap-2">${ico("archivo",14)} Archivar</button>`}
        ${v.telefonoCliente ? `<a href="https://wa.me/503${String(v.telefonoCliente).replace(/\\D/g,'')}" target="_blank" class="btn-g px-4 py-2.5 inline-flex items-center gap-2">${ico("chat",14)} Escribir al cliente</a>`:""}
        ${v.telefonoCliente && verCobros() ? `<button onclick="estadoCuenta('${v.id}')" class="btn-p px-4 py-2.5 inline-flex items-center gap-2">${ico("chat",14)} Enviar estado de cuenta</button>`:""}
        ${yo?.admin
          ? `<button onclick="eliminar('${v.id}')" class="btn-g btn-d px-4 py-2.5 flex items-center gap-2 ml-auto">${ico("basura",14)} Papelera</button>`
          : `<span class="t-xs self-center flex items-center gap-1.5">${ico("candado",12)} Solo un admin puede mandar a la papelera</span>`}
      </div>
    </div></div>
  </div>`;
  m.querySelectorAll('details.plegable').forEach(d=>{ const t = d.querySelector('summary > .flex-1')?.textContent; if(plegAbiertos.includes(t)){ d.open = true; if(/Historial/.test(t)) cargarHistorial(v.id); } });
  m.onclick = cerrar;
};
window.cerrar = function(){ abiertoId=null; editando=false; const m=document.getElementById('modal'); m.className="hidden"; m.innerHTML=""; };

window.toggleEditar = function(){ if(!puedeCrear()){ toast("No tienes permiso para editar carros.","warn"); return; } editando = !editando; if(abiertoId) abrirDetalle(abiertoId, true); };

window.guardarDatos = function(id){
  if(!puedeCrear()){ toast("No tienes permiso para editar carros.","err"); return; }
  const g = i => (document.getElementById(i)?.value || "").trim();
  const v = autos.find(a=>a.id===id) || {};
  const datos = {};
  if(document.getElementById('edVeh')){
    datos.vehiculo = g('edVeh'); datos.vin = g('edVin').toUpperCase(); datos.plataforma = g('edPlat') || "Copart";
    if(document.getElementById('edCosto')){ const cc = Number(g('edCosto'))||0; if(cc!==costoCompra(v)){ guardarFin(id,{ costo_subasta:cc }).catch(e=>toast('No se guardó el costo: '+e.code,'err')); registrar('costo', id, `Cambió el costo de compra a ${money(cc)}`); } }
    datos.precio_venta = Number(g('edVenta'))||0;
  }
  if(document.getElementById('edCli')){
    datos.nombreCliente = g('edCli'); datos.telefonoCliente = g('edTel'); datos.deseoCliente = g('edDeseo');
  }
  const asignaCarro = datos.vehiculo && !v.vehiculo, asignaCli = datos.nombreCliente && !v.nombreCliente;
  if(datos.vehiculo===""&&v.vehiculo){ toast("Escribe el vehículo.","warn"); return; }
  updateDoc(doc(db,"vehiculos",id), datos).catch(e=> toast("No se pudo guardar en el servidor: "+(e.code||e.message),"err"));
  registrar('datos', id, Object.keys(datos).filter(k=>String(datos[k])!==String(v[k]??'')).map(k=>({vehiculo:'vehículo',vin:'VIN',plataforma:'subasta',precio_venta:'precio de venta',nombreCliente:'cliente',telefonoCliente:'teléfono',deseoCliente:'lo que busca'}[k]||k)).join(', ').replace(/^/,'Editó: ') || 'Editó datos');
  Object.assign(v, datos);            // la ficha cambia al instante
  editando = false;
  toast(asignaCarro ? "Carro asignado a "+(v.nombreCliente||"la unidad")+"." : asignaCli ? "Cliente asignado." : "Datos actualizados.");
  if(asignaCarro || asignaCli) celebrar();
  abrirDetalle(id, true);
};


/* ════════ ACCIONES ════════ */
async function confirmaOrden(v, def){
  const f = faltaAntes(v, def); if(!f.length) return true;
  const r = await dialogo({ titulo:'Antes falta otro paso', texto:`Para <b>${esc(def.t)}</b> todavía falta: <b>${f.slice(0,3).map(x=>esc(x.t)).join(', ')}</b>${f.length>3?` y ${f.length-3} más`:''}.<br>Si de verdad ya se hizo, puedes marcarla igual.`, ok:'Marcar de todos modos' });
  return !!r;
}
window.marcar = async function(id, k, ok){
  const v = autos.find(a=>a.id===id); if(!v) return;
  const def = defT(v).find(t=>t.k===k); if(!def) return;
  if(!puedeT(def)){ toast("No tienes el área "+areaN(def.a)+" habilitada.","err"); return; }
  if(def.multi && resp(def).length) return marcarMulti(id, k, miMarca(v,def));
  if(!ok && !(await confirmaOrden(v, def))){ pintarTodo(); if(abiertoId) abrirDetalle(abiertoId, true); return; }

  const st = v.tareas?.[k] || {};
  let sinComprobante = null;

  // Tareas que exigen comprobante: si no hay foto, se puede dejar constancia
  // (el esquema permite efectivo confirmado de recibido).
  if(!ok && def.foto && !(st.fotos||[]).length){
    const rr = await dialogo({ titulo:'Esta tarea pide comprobante', texto:`<b>${esc(def.t)}</b><br>Todavía no hay foto. Si fue en efectivo o no hay comprobante, deja constancia de quién lo recibió. Si no, cancela y sube la foto primero.`,
      campos:[{ label:'Constancia', value:'Recibido en efectivo por '+(yo.nombre||'') }], ok:'Marcar con constancia' });
    if(rr===null) return;                           // canceló: sube la foto
    const motivo = rr[0];
    if(!motivo.trim()){ toast("Escribe una constancia o sube el comprobante.","warn"); return; }
    sinComprobante = motivo.trim();
  }

  let monto = null;
  if(!ok && esGasto(def) && !tieneMonto(montoDe(v,k))){
    const r = await pedirMonto('¿Cuánto se pagó?', `<b>${esc(def.t)}</b><br>Se suma al costo real del carro.`);
    if(r===null) return;
    if(r!=='') monto = r;
  }
  const tareas = { ...(v.tareas||{}) };
  tareas[k] = ok
    ? { ...st, ok:false }
    : { ...st, ok:true, por:yo.usuario, fecha:new Date().toISOString(), ...(sinComprobante?{sinComprobante}:{}) };
  if(monto!=null){ guardarFin(id, { montos:{ [k]:monto } }).catch(e=>toast('No se guardó el monto: '+e.code,'err')); registrar('monto', id, `${def.t}: ${money(monto)}`); }
  try{
    await updateDoc(doc(db,"vehiculos",id), { ["tareas."+k]: tareas[k] });
    registrar('tarea', id, ok ? `Reabrió: ${def.t}` : `Marcó: ${def.t}${sinComprobante?' (sin comprobante: '+sinComprobante+')':''}`);
    if(!ok){ celebrar(); toast(""+def.t); } else toast("Tarea reabierta.");
  }catch(e){ toast("No se pudo guardar: "+e.code,"err"); }
};

// ── Comprobantes ──
window.subirFoto = async function(id, k){
  const inp = document.getElementById(`f-${k}`);
  if(!inp || !inp.files.length){ toast("Elige una foto primero.","warn"); return; }
  const v = autos.find(a=>a.id===id); if(!v) return;
  const def = defT(v).find(t=>t.k===k);
  if(!puedeT(def)){ toast("No tienes esta área habilitada.","err"); return; }

  const file = inp.files[0];
  if(file.size > 25*1024*1024){ toast("El archivo pesa demasiado.","warn"); return; }

  toast("Subiendo comprobante…","warn");
  try{
    const g = await guardarFotoDB(file, id, k);
    const st   = v.tareas?.[k] || {};
    const fotos = [ ...(st.fotos||[]), { fid:g.fid, mini:g.mini, tipo:g.tipo, nombre:file.name, por:yo.usuario, fecha:new Date().toISOString() } ];
    const tareas = { ...(v.tareas||{}) };
    tareas[k] = { ...st, fotos };
    await updateDoc(doc(db,"vehiculos",id), { ["tareas."+k]: tareas[k] });
    inp.value = "";
    registrar('foto', id, `Subió comprobante: ${def.t}`);
    toast("Comprobante guardado.");
  }catch(e){
    toast("No se pudo subir: "+(e.message||e.code), "err");
  }
};

window.borrarFoto = async function(id, k, idx){
  const v = autos.find(a=>a.id===id); if(!v) return;
  const def = defT(v).find(t=>t.k===k);
  if(!puedeT(def)){ toast("No tienes esta área habilitada.","err"); return; }
  if(!confirm("¿Quitar este comprobante de la tarea?")) return;
  const st = v.tareas?.[k] || {};
  const fotos = (st.fotos||[]).filter((_,i)=>i!==idx);
  const tareas = { ...(v.tareas||{}) };
  tareas[k] = { ...st, fotos };
  try{ await updateDoc(doc(db,"vehiculos",id), { ["tareas."+k]: tareas[k] }); toast("Comprobante quitado."); }
  catch(e){ toast("Error.","err"); }
};

// Cada persona marca SOLO su parte (marketing: Facebook, grupo de WhatsApp, etc.)
window.marcarMulti = async function(id, k, yaHecho){
  const v = autos.find(a=>a.id===id); if(!v) return;
  const def = defT(v).find(t=>t.k===k); if(!def) return;
  if(!puedeT(def)){ toast("No tienes el área "+areaN(def.a)+" habilitada.","err"); return; }
  if(!yaHecho && !(await confirmaOrden(v, def))){ pintarTodo(); if(abiertoId) abrirDetalle(abiertoId, true); return; }
  const st = v.tareas?.[k] || {};
  const marcas = { ...(st.marcas||{}) };
  if(yaHecho) delete marcas[yo.usuario]; else marcas[yo.usuario] = new Date().toISOString();
  const tareas = { ...(v.tareas||{}) };
  tareas[k] = { ...st, marcas };
  try{
    await updateDoc(doc(db,"vehiculos",id), { ["tareas."+k]: tareas[k] });
    const req = resp(def), listos = req.filter(u=>marcas[u]).length;
    if(!yaHecho) celebrar();
    registrar('tarea', id, yaHecho ? `Quitó su parte: ${def.t}` : `Marcó su parte: ${def.t}`);
    toast(yaHecho ? "Quitaste tu marca." : `Tu parte lista (${listos}/${req.length})`);
  }catch(e){ toast("No se pudo guardar: "+e.code,"err"); }
};

window.togArea = async function(u, k, on){
  if(!yo?.admin) return;
  const cur = usersData[u]?.areas || [];
  const nue = on ? Array.from(new Set([...cur,k])) : cur.filter(x=>x!==k);
  try{ await updateDoc(doc(db,"usuarios",u), { areas:nue }); registrar('permiso', null, `${on?'Dio':'Quitó'} el área ${areaN(k)} a ${nombreU(u)}`); toast(`${usersData[u].nombre}: ${on?"+":"−"} ${areaN(k)}`); }
  catch(e){ toast("Error al guardar permiso.","err"); }
};

window.ponMonto = async function(id, k){
  const v = autos.find(a=>a.id===id); if(!v) return;
  const def = defT(v).find(t=>t.k===k); if(!def || !puedeT(def)){ toast("No tienes esta tarea habilitada.","err"); return; }
  const st = v.tareas?.[k] || {};
  const r = await pedirMonto('Monto pagado', `<b>${esc(def.t)}</b>`, montoDe(v,k) ?? '');
  if(r===null) return;
  try{ await guardarFin(id, { montos:{ [k]: r==='' ? null : r } }); registrar('monto', id, `${def.t}: ${r===''?'sin monto':money(r)}`); toast(r===''?"Monto quitado.":"Monto guardado: "+money(r)); }catch(e){ toast("No se pudo guardar: "+e.code,"err"); }
};
window.addGasto = async function(id){
  if(!verFin()){ toast("No tienes permiso de finanzas.","err"); return; }
  const v = autos.find(a=>a.id===id); if(!v) return;
  const c = document.getElementById('gaCon')?.value.trim(), m = Number(document.getElementById('gaMon')?.value);
  if(!c || !m){ toast("Escribe el concepto y el monto.","warn"); return; }
  const gastos = [ ...gastosDe(v), { concepto:c, monto:m, por:yo.usuario, fecha:new Date().toISOString() } ];
  try{ await guardarFin(id, { gastos }); registrar('gasto', id, `Agregó gasto: ${c} ${money(m)}`); toast(`Gasto de ${money(m)} agregado.`); }catch(e){ toast("No se pudo guardar: "+e.code,"err"); }
};
window.quitarGasto = async function(id, i){
  if(!verFin()) return;
  const v = autos.find(a=>a.id===id); if(!v) return;
  const g0 = gastosDe(v)[i]; if(!confirm(`¿Quitar "${g0?.concepto}"?`)) return;
  const gastos = gastosDe(v).filter((_,x)=>x!==i);
  try{ await guardarFin(id, { gastos }); registrar('gasto', id, `Quitó gasto: ${g0?.concepto} ${money(g0?.monto)}`); toast("Gasto quitado."); }catch(e){ toast("No se pudo: "+e.code,"err"); }
};
const puedeLogistica = () => puedeCrear() || puede('naviera') || puede('aduana');
window.guardarLogistica = async function(id){
  if(!puedeLogistica()){ toast("No tienes permiso para cambiar la llegada.","err"); return; }
  const eta = document.getElementById('lgEta')?.value || '';
  try{ await updateDoc(doc(db,"vehiculos",id), { eta }); toast("Llegada guardada."); }catch(e){ toast("No se pudo guardar: "+e.code,"err"); }
};
// Estado de cuenta para el cliente por WhatsApp (pagos por etapa, sin crédito)
window.estadoCuenta = function(id){
  const v = autos.find(a=>a.id===id); if(!v) return;
  const nombre = (v.nombreCliente||'').split(' ')[0] || 'cliente';
  const carro = v.vehiculo || 'carro';
  const et = etapas(v), fa = et.findIndex(x=>x.cur), e = et[fa>=0?fa:et.length-1];
  const vta = Number(v.precio_venta||0), cob = pagado(v), fal = saldo(v), eta = etaInfo(v);
  const abonos = (v.abonos||[]).map(a=>`   • ${fch(ms_(a.fecha))} — ${money(a.monto)}`).join('\n');
  const msg = [
    `Hola ${nombre} 👋`,
    `Te compartimos cómo va tu *${carro}* con *Importaciones Yesica*:`,
    ``,
    `📍 *Etapa:* ${fa>=0?fa+1:et.length} de ${et.length} · ${e.n}`,
    `🚗 *Estado:* ${estadoDe(v).t}`,
    eta ? `🚢 *Llegada estimada:* ${eta.f}` : null,
    ``,
    vta ? `💰 *Precio:* ${money(vta)}` : null,
    `✅ *Pagado:* ${money(cob)}`,
    abonos || null,
    vta ? (fal>0 ? `⏳ *Pendiente:* ${money(fal)}` : `🎉 *Pagado por completo*`) : null,
    ``,
    `Cualquier duda, aquí estamos. ¡Gracias por tu confianza! 💗`
  ].filter(x=>x!==null).join('\n');
  const n = String(v.telefonoCliente||'').replace(/\D/g,''), num = n.length===8 ? '503'+n : n;
  window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, '_blank');
};
/* ════════ COTIZACIÓN QUE LLEGA DESDE LA CALCULADORA ════════
   La calculadora abre el control con #cotizacion=<datos>. Se guarda en un carro existente o se crea uno nuevo. */
let cotPendiente = (()=>{
  const m = location.hash.match(/^#cotizacion=([\w-]+)/);
  if(!m){ try{ const g = JSON.parse(sessionStorage.getItem('cotPend')||'null'); return g && Array.isArray(g.partidas) ? g : null; }catch(e){ return null; } }
  try{
    const b = m[1].replace(/-/g,'+').replace(/_/g,'/'), pad = b + '==='.slice((b.length+3)%4);
    const c = JSON.parse(decodeURIComponent(escape(atob(pad))));
    history.replaceState(null, '', location.pathname + location.search);
    if(!Array.isArray(c.partidas)) return null;
    try{ sessionStorage.setItem('cotPend', JSON.stringify(c)); }catch(e){}   // por si hay que entrar con Google antes (la página se recarga)
    return c;
  }catch(e){ return null; }
})();
const subastaDe = c => (c.partidas||[]).find(x=>x.k==='subasta')?.m || 0;
function cerrarCot(){ document.getElementById('cotOv')?.remove(); }
window.cerrarCot = cerrarCot;
function mostrarCotizacion(){
  const c = cotPendiente; if(!c || !yo) return; cotPendiente = null; try{ sessionStorage.removeItem('cotPend'); }catch(e){}
  if(!verFin()){ toast("Llegó una cotización de la calculadora, pero necesitas el permiso de finanzas para guardarla.","warn"); return; }
  const act = autos.filter(a=>!a.archivado);
  const nom = v => esc(v.vehiculo) || (v.nombreCliente ? "Encargo de "+esc(v.nombreCliente.split(" ")[0]) : "Carro por asignar");
  const q = String(c.carro||'').toLowerCase(), lote = String(c.lote||'').toLowerCase();
  const sugerido = act.find(v => (lote && String(v.vin||'').toLowerCase().includes(lote)) || (q && String(v.vehiculo||'').toLowerCase()===q));
  const ov = document.createElement('div'); ov.id = 'cotOv'; ov.className = 'cot-ov';
  ov.innerHTML = `<div class="cot" role="dialog" aria-label="Cotización de la calculadora">
    <div class="cot-cab"><div><p class="ceja" style="margin:0">Desde la calculadora</p>
      <h3 class="cot-t">${esc(c.carro)||'Cotización'}${c.lote?` <span class="t-xs">· Lote ${esc(c.lote)}</span>`:''}</h3>
      <p class="t-xs">${esc(c.subasta||'')}${c.oferta?` · oferta ${money(c.oferta)}`:''}${c.compraFinal?` · compra final ${money(c.compraFinal)}`:''}${c.cliente?` · ${esc(c.cliente)}`:''}</p></div>
      <button class="pe-ib" onclick="cerrarCot()" aria-label="Cerrar">${ico("cerrar",15,2)}</button></div>
    <div class="costos mt-3">${c.partidas.map(x=>`<div class="co-f"><span class="flex-1 min-w-0 truncate">${esc(x.n)}</span><b class="num">${money(x.m)}</b></div>`).join('')}
      <div class="co-f co-t"><span class="flex-1">Costo estimado</span><b class="num">${money(c.costoTotal)}</b></div>
      <div class="co-f"><span class="flex-1">Venta sugerida</span><b class="num">${money(c.ventaSugerida)}</b></div>
      <div class="co-f"><span class="flex-1">Ganancia neta</span><b class="num" style="color:${c.gananciaNeta>=0?'var(--ok-txt)':'var(--danger)'}">${money(c.gananciaNeta)}</b></div>
    </div>
    <p class="lbl mt-4">¿Dónde la guardo?</p>
    <div class="flex gap-2 flex-wrap mt-2">
      <select id="cotCarro" class="inp flex-1 min-w-[200px]">${act.map(v=>`<option value="${v.id}" ${sugerido&&sugerido.id===v.id?'selected':''}>${nom(v)}${v.nombreCliente&&v.vehiculo?' · '+esc(v.nombreCliente):''}${cotDe(v)?' (ya tiene)':''}</option>`).join('')}</select>
      <button class="btn-p px-4 py-2.5" onclick="cotGuardar()" ${act.length?'':'disabled'}>Guardar en este carro</button>
    </div>
    ${puedeCrear()?`<button class="pe-add mt-3" onclick="cotNueva()">${ico("mas",14,2)} Crear un carro nuevo con estos datos</button>`:''}
  </div>`;
  ov.addEventListener('click', e=>{ if(e.target===ov) cerrarCot(); });
  document.body.appendChild(ov);
  window.__cot = c;
}
window.cotGuardar = async function(){
  const c = window.__cot, id = document.getElementById('cotCarro')?.value; if(!c || !id) return;
  const v = autos.find(a=>a.id===id); if(!v) return;
  if(cotDe(v) && !confirm('Este carro ya tiene una cotización. ¿La reemplazo con la nueva?')) return;
  const fin = { cotizacion:c }, datos = {};
  if(!costoCompra(v) && subastaDe(c)) fin.costo_subasta = subastaDe(c);
  try{ await guardarFin(id, fin); }catch(e){ toast("No se pudo guardar: "+(e.code||e.message),"err"); return; }
  registrar('cotizacion', id, `Guardó cotización de la calculadora (estimado ${money(c.costoTotal)})`);
  if(!Number(v.precio_venta) && c.ventaSugerida) datos.precio_venta = c.ventaSugerida;
  try{ if(Object.keys(datos).length) await updateDoc(doc(db,"vehiculos",id), datos); cerrarCot(); toast("Cotización guardada en el carro."); abrirDetalle(id); }
  catch(e){ toast("No se pudo guardar: "+(e.code||e.message),"err"); }
};
window.cotNueva = function(){
  const c = window.__cot; if(!c) return;
  if(!puedeCrear()){ toast("No tienes permiso para agregar carros.","err"); return; }
  cerrarCot(); ir('nuevo');
  const pon = (i,val) => { const e = document.getElementById(i); if(e && val!=null && val!=='') e.value = val; };
  pon('fVeh', c.carro); pon('fVin', String(c.lote||'').toUpperCase()); pon('fPlat', c.subasta);
  pon('fCosto', subastaDe(c)); pon('fVenta', c.ventaSugerida); pon('nCli', c.cliente);
  setTipo(c.cliente ? 'Encargo' : 'Stock');
  window.__cotNueva = c;
  toast("Datos de la calculadora puestos. Revisa y registra.");
};
function suscribirFin(){
  if(finSub || !verFin()) return; finSub = true;
  onSnapshot(collection(db,"gastosEmpresa"), sn=>{
    gastosEmp = []; sn.forEach(d=> gastosEmp.push({ id:d.id, ...d.data() }));
    pintarFinMes();
  }, e=> console.warn("gastosEmpresa:", e.code));
  onSnapshot(collection(db,"finanzas"), sn=>{
    finMap = {}; sn.forEach(d=> finMap[d.id] = d.data());
    pintarTodo(); if(abiertoId) abrirDetalle(abiertoId, true);
    if(yo?.admin && !migrado) setTimeout(migrarFinanzas, 1500);
  }, e=> console.warn("finanzas:", e.code));
}
// Una sola vez: muda costos, gastos, montos y cotizaciones que quedaron dentro de cada carro
async function migrarFinanzas(){
  if(migrado || !yo?.admin) return; migrado = true;
  let n = 0;
  for(const v of autosTodos()){
    const fin = {}, borrar = {};
    if(v.costo_subasta!==undefined){ if(F(v).costo_subasta===undefined) fin.costo_subasta = Number(v.costo_subasta)||0; borrar.costo_subasta = deleteField(); }
    if(v.gastos!==undefined){ if(F(v).gastos===undefined) fin.gastos = v.gastos; borrar.gastos = deleteField(); }
    if(v.cotizacion!==undefined){ if(F(v).cotizacion===undefined) fin.cotizacion = v.cotizacion; borrar.cotizacion = deleteField(); }
    const montos = {};
    Object.keys(v.tareas||{}).forEach(k=>{ const st = v.tareas[k];
      if(st && ('monto' in st || 'montoPor' in st)){
        if(tieneMonto(st.monto) && F(v).montos?.[k]===undefined) montos[k] = st.monto;
        borrar[`tareas.${k}.monto`] = deleteField(); borrar[`tareas.${k}.montoPor`] = deleteField();   // campo por campo: no pisa cambios recientes
      } });
    if(Object.keys(montos).length) fin.montos = { ...(F(v).montos||{}), ...montos };
    if(!Object.keys(borrar).length) continue;
    try{ if(Object.keys(fin).length) await guardarFin(v.id, fin); await updateDoc(doc(db,"vehiculos",v.id), borrar); n++; }
    catch(e){ console.warn("No se pudo mudar", v.id, e.code); }
  }
  if(n) toast(`Listo: el dinero de ${n} carro${n>1?'s':''} quedó protegido aparte.`);
}

/* ════════ DISTRIBUCIÓN: Hoy · Carros · + · (Clientes / Llegadas / Dinero) · Más ════════ */
let filtroEt = 'todas';
const ETAPAS_F = [['todas','Todas'],['busca','Buscando'],['subasta','Subasta'],['camino','En camino'],['pais','En el país'],['listo','Entregado']];
function grupoEtapa(v){ const e = estadoDe(v).t;
  return e==='Buscando carro' ? 'busca' : (e==='Ganado en subasta'||e==='Por iniciar') ? 'subasta' : e==='En camino' ? 'camino' : (e==='En el país'||e==='Liberado') ? 'pais' : 'listo'; }
function pintarEtapasF(ls){
  const box = document.getElementById('etapasF'); if(!box) return;
  const n = k => k==='todas' ? ls.length : ls.filter(v=>grupoEtapa(v)===k).length;
  box.innerHTML = ETAPAS_F.map(([k,t])=>`<button class="et-c${filtroEt===k?' on':''}" onclick="setEt('${k}')">${t} <i>${n(k)}</i></button>`).join('');
}
window.setEt = k => { filtroEt = k; pintarFlota(); };
// Pestaña principal según el trabajo de cada quien
function rolTab(){ if(!yo) return null; if(verFin()) return 'finanzas'; if(verCobros()) return 'clientes'; if(puede('naviera')||puede('aduana')) return 'llegadas'; return null; }
function ajustarNav(){
  const prin = rolTab();
  const ver = { tbCli: verCobros(), tbLleg: yo?.admin || puede('naviera') || puede('aduana') || puedeCrear(), tbFin: verFin() };
  Object.entries(ver).forEach(([id,ok])=>{ const b = document.getElementById(id); if(!b) return; b.classList.toggle('hidden', !ok); b.classList.toggle('rail-sec', ok && PGS_TAB[id]!==prin); });
}
const PGS_TAB = { tbCli:'clientes', tbLleg:'llegadas', tbFin:'finanzas' };
window.abrirMas = function(){
  if(document.getElementById('masOv')){ cerrarMas(); return; }
  const prin = rolTab(), n = (document.getElementById('badgeMias')?.textContent)||'';
  const it = [
    ['mias','tareas','Todas mis tareas', n && n!=='0' ? n+' pendientes' : ''],
    verCobros() && prin!=='clientes' ? ['clientes','usuario','Clientes','Pagos y estado de cada cliente'] : null,
    (yo?.admin || puede('naviera') || puede('aduana') || puedeCrear()) && prin!=='llegadas' ? ['llegadas','avion','Llegadas','Fechas estimadas y atrasos'] : null,
    verFin() && prin!=='finanzas' ? ['finanzas','finanzas','Dinero','Resumen del mes y costos'] : null,
    ['archivo','archivo','Archivo','Carros terminados y papelera'],
    yo?.admin ? ['usuarios','equipo','Equipo','Tareas del proceso y permisos'] : null,
  ].filter(Boolean);
  const ov = document.createElement('div'); ov.id = 'masOv'; ov.className = 'mas-ov';
  ov.innerHTML = `<div class="mas">
    <div class="mas-yo"><span class="avatar" style="background:var(--brand)">${esc((yo?.nombre||'?').charAt(0))}</span><div><b>${esc(yo?.nombre||'')}</b><span class="t-xs">${yo?.admin?'Administrador':'Equipo'}</span></div></div>
    ${it.map(([p,i,t,d])=>`<button class="mas-i" onclick="ir('${p}')"><span class="mas-ic">${ico(i,18,1.7)}</span><span class="flex-1 text-left"><b>${t}</b>${d?`<small>${d}</small>`:''}</span>${ico('flecha',15,1.8)}</button>`).join('')}
    <div class="mas-pie"><button class="btn-g px-4 py-2.5" onclick="cambiarTema()">Cambiar tema</button><button class="btn-g px-4 py-2.5" onclick="salir()">Cerrar sesión</button></div>
  </div>`;
  ov.addEventListener('click', e=>{ if(e.target===ov) cerrarMas(); });
  document.body.appendChild(ov);
};
function cerrarMas(){ document.getElementById('masOv')?.remove(); }
window.cerrarMas = cerrarMas;

// Siguiente paso de cada carro que me toca (lo mismo que llega por Telegram)
function siguientesMios(){
  const out = [];
  autos.filter(v=>!v.archivado).forEach(v=>{
    const ls = tareasDe(v);
    pasos(v).forEach(t=>{
      if(!esMia(t)) return;
      if(t.k===LLAVES(v).lleg && v.eta && Date.parse(v.eta+'T12:00:00') > Date.now()+86400000) return;   // el barco aún no llega
      if(t.multi && (v.tareas?.[t.k]?.marcas||{})[yo.usuario]) return;
      out.push({ v, t, paso:ls.indexOf(t)+1, total:ls.length, quieto: atraso(v) || 0 });
    });
  });
  return out.sort((a,b)=> (b.quieto-a.quieto) || (a.paso-b.paso));
}
const telDe = v => { const n = String(v.telefonoCliente||'').replace(/\D/g,''); return n.length===8 ? '503'+n : n; };
function accionDe(v, t){
  if(esGasto(t)) return { txt:'Pagar', cls:'p', fn:`hoyMarcar(this,'${v.id}','${t.k}','ok')` };
  if(t.pago) return verCobros() ? { txt:'Abonar', cls:'p', fn:`abrirAbono('${v.id}')` } : { txt:'Ver', cls:'p', fn:`abrirDetalle('${v.id}')` };
  if(t.foto) return { txt:'Subir', cls:'p', fn:`hoyMarcar(this,'${v.id}','${t.k}','foto')` };
  if(/whats|avisar|estatus|cliente|opciones/i.test(t.t) && v.telefonoCliente) return { txt:'WhatsApp', cls:'w', fn:`whatsCliente('${v.id}')` };
  if(t.multi && respons(t.a).length) return { txt:'Mi parte', cls:'p', fn:`hoyMarcar(this,'${v.id}','${t.k}','multi')` };
  return { txt:'Hecho', cls:'p', fn:`hoyMarcar(this,'${v.id}','${t.k}','ok')` };
}
window.abrirAbono = function(id){ abrirDetalle(id); setTimeout(()=>{ const d = [...document.querySelectorAll('details.plegable')].find(x=>/Pagos/.test(x.querySelector('summary')?.textContent||'')); if(d){ d.open = true; d.scrollIntoView({block:'center', behavior:'smooth'}); } }, 120); };
window.whatsCliente = function(id){
  const v = autos.find(a=>a.id===id); if(!v) return;
  if(verCobros()){ estadoCuenta(id); return; }
  const msg = `Hola ${(v.nombreCliente||'').split(' ')[0]} 👋, te saludamos de *Importaciones Yesica*. Te escribimos sobre tu ${v.vehiculo||'carro'}.`;
  window.open(`https://wa.me/${telDe(v)}?text=${encodeURIComponent(msg)}`, '_blank');
};
function filaTarea(x){
  const { v, t } = x, a = accionDe(v,t);
  const sub = [esc(v.vehiculo)||(v.nombreCliente?'Encargo de '+esc(v.nombreCliente.split(' ')[0]):'Carro por asignar'), v.nombreCliente&&v.vehiculo?esc(v.nombreCliente.split(' ')[0]):'', (x.paso ? `paso ${x.paso} de ${x.total}` : `cada ${cadaDias(t)===1?'día':cadaDias(t)+' días'}`)].filter(Boolean).join(' · ');
  return `<div class="hp-f" onclick="abrirDetalle('${v.id}')">
    <button class="hoy-ck" title="Marcar como hecha" onclick="event.stopPropagation();hoyMarcar(this,'${v.id}','${t.k}','${t.foto?'foto':(t.multi&&respons(t.a).length?'multi':'ok')}')">${t.foto?ico("clip",13,2):ico("ok",13,3)}</button>
    <div class="min-w-0 flex-1"><p class="hp-t">${esc(t.t)}</p><p class="hp-s">${sub}${x.quieto?` · <b class="hp-w">${x.quieto} días sin avance</b>`:''}</p></div>
    <button class="hp-a ${a.cls}" onclick="event.stopPropagation();${a.fn}">${a.txt}</button>
  </div>`;
}
function pintarHoyPag(){
  const box = document.getElementById('hoyPag'); if(!box || !yo) return;
  const nom = (yo.nombre||'').split(' ')[0];
  const sig = siguientesMios(), hechas = window.__hechasHoy || 0;
  const fecha = new Date().toLocaleDateString('es-SV',{weekday:'long', day:'numeric', month:'short'}).replace('.','');
  TITULOS.hoy = [fecha, 'Hola,', nom || 'equipo', sig.length ? (n=>`${n===1?'Un carro espera':n+' carros esperan'} tu siguiente paso`)(new Set(sig.map(x=>x.v.id)).size) : 'Nada pendiente para ti por ahora'];
  if(!document.getElementById('pgHoy').classList.contains('hidden')){
    document.getElementById('cejaPagina').textContent = TITULOS.hoy[0];
    ponTitulo(document.getElementById('tituloPagina'), TITULOS.hoy[1], TITULOS.hoy[2]);
    document.getElementById('subPagina').textContent = TITULOS.hoy[3];
  }
  const bm = document.getElementById('badgeMias'); if(bm){ bm.innerText = sig.length; bm.classList.toggle('cero', !sig.length); }
  const act = autos.filter(v=>!v.archivado);
  const bloques = [];
  // Dueños: el pulso del mes
  if(verFin()){
    const r = resumenMes(new Date().toISOString().slice(0,7));
    bloques.push(`<button class="hp-hero ${r.neta<0?'neg':''}" onclick="ir('finanzas')"><span class="fm-l">Utilidad neta de ${nombreMes(new Date().toISOString().slice(0,7)).split(' ')[0].toLowerCase()}</span>
      <b class="num">${money(r.neta)}</b><span class="fm-s">${r.vendidos.length} vendido${r.vendidos.length===1?'':'s'} · gastos ${money(r.gastos)} · te deben ${money(act.reduce((s,v)=>s+saldo(v),0))}</span></button>`);
  }
  // Necesita atención
  const at = [];
  act.forEach(v=>{ const d = atraso(v); if(d!=null && (yo.admin || pendientesMias(v).length)) at.push({ p:d, h:`<div class="hp-f" onclick="abrirDetalle('${v.id}')"><div class="min-w-0 flex-1"><p class="hp-t">${esc(v.vehiculo||'Encargo de '+(v.nombreCliente||'').split(' ')[0])} trabado</p><p class="hp-s">${d} días sin avance · ${esc(estadoDe(v).t)}</p></div><button class="hp-a p">Ver</button></div>` }); });
  act.forEach(v=>{ const e = etaInfo(v); if(e?.tarde) at.push({ p:50, h:`<div class="hp-f" onclick="abrirDetalle('${v.id}')"><div class="min-w-0 flex-1"><p class="hp-t">${esc(v.vehiculo)}: no ha llegado</p><p class="hp-s">${e.txt}</p></div><button class="hp-a p">Ver</button></div>` }); });
  if(yo.admin || puedeCrear()) act.forEach(v=>{ if(llegoSinVender(v) && !v.reparar && !v.sinReparar && T_STK.some(t=>t.rep)) at.push({ p:45, h:`<div class="hp-f" onclick="abrirDetalle('${v.id}')"><div class="min-w-0 flex-1"><p class="hp-t">${esc(v.vehiculo||'Carro')}: llegó sin venderse</p><p class="hp-s">¿Se vende así o se repara?</p></div><button class="hp-a p">Decidir</button></div>` }); });
  if(verFin()) act.forEach(v=>{ const ct = cotDe(v); if(!ct) return; const dif = costosDe(v).total - Number(ct.costoTotal||0); if(dif>0) at.push({ p:40, h:`<div class="hp-f" onclick="abrirDetalle('${v.id}')"><div class="min-w-0 flex-1"><p class="hp-t">${esc(v.vehiculo)}: se pasó del estimado</p><p class="hp-s">+${money(dif)} contra la calculadora</p></div><button class="hp-a p">Ver</button></div>` }); });
  if(yo.admin) Object.keys(EQUIPO).filter(u=>!usersData[u] && !accesosMap[u]).forEach(u=> at.push({ p:1, h:`<div class="hp-f" onclick="ir('usuarios');setTimeout(()=>verEquipo('personas'),50)"><div class="min-w-0 flex-1"><p class="hp-t">${esc(EQUIPO[u].nombre)} sin cuenta</p><p class="hp-s">No puede entrar hasta que le crees su acceso</p></div><button class="hp-a p">Crear</button></div>` }));
  if(at.length) bloques.push(`<div class="hp-c lado"><p class="hp-ct">Necesita atención <span>${at.length}</span></p>${at.sort((a,b)=>b.p-a.p).slice(0,5).map(x=>x.h).join('')}</div>`);
  // Mi siguiente paso
  bloques.push(`<div class="hp-c"><p class="hp-ct">Tu siguiente paso <span>${sig.length ? `<button class="hp-lnk" onclick="ir('mias')">Todas mis tareas →</button>` : ''}</span></p>
    ${sig.length ? sig.slice(0,8).map(filaTarea).join('') + (sig.length>8?`<button class="hp-mas" onclick="ir('mias')">Ver ${sig.length-8} más</button>`:'')
      : `<div class="hp-vacio">${ico("ok",22,2.2)}<p><b>Todo al día.</b>${hechas?` Hoy marcaste ${hechas}.`:''} Cuando un carro llegue a una tarea tuya, aparece aquí.</p></div>`}</div>`);
  // Ventas: clientes con saldo
  if(verCobros() && !yo.admin){
    const cl = act.filter(v=>v.nombreCliente && saldo(v)>0).sort((a,b)=>saldo(b)-saldo(a)).slice(0,4);
    if(cl.length) bloques.push(`<div class="hp-c lado"><p class="hp-ct">Clientes con saldo <span><button class="hp-lnk" onclick="ir('clientes')">Ver todos →</button></span></p>${cl.map(v=>`<div class="hp-f" onclick="abrirDetalle('${v.id}')"><div class="min-w-0 flex-1"><p class="hp-t">${esc(v.nombreCliente)}</p><p class="hp-s">${esc(v.vehiculo||'Buscando carro')} · ${esc(estadoDe(v).t)} · debe ${money(saldo(v))}</p></div>${v.telefonoCliente?`<button class="hp-a w" onclick="event.stopPropagation();estadoCuenta('${v.id}')">Estado</button>`:''}</div>`).join('')}</div>`);
  }
  // Operación: llegadas próximas
  if(!verFin() && (puede('naviera')||puede('aduana'))){
    const ll = act.filter(v=>etaInfo(v)).sort((a,b)=>etaInfo(a).d-etaInfo(b).d).slice(0,4);
    if(ll.length) bloques.push(`<div class="hp-c lado"><p class="hp-ct">Próximas llegadas <span><button class="hp-lnk" onclick="ir('llegadas')">Ver todas →</button></span></p>${ll.map(v=>`<div class="hp-f" onclick="abrirDetalle('${v.id}')"><div class="min-w-0 flex-1"><p class="hp-t">${esc(v.vehiculo)}</p><p class="hp-s">${etaInfo(v).f}</p></div><span class="hp-a ${etaInfo(v).tarde?'p':'w'}">${etaInfo(v).txt.replace('Llega ','')}</span></div>`).join('')}</div>`);
  }
  box.innerHTML = `<div class="hp">${bloques.join('')}</div>`;
}
function pintarClientes(){
  const box = document.getElementById('cliPag'); if(!box) return;
  if(!verCobros()){ box.innerHTML = `<div class="vacio"><p class="t-md">No tienes permiso de cobros.</p></div>`; return; }
  const ls = autos.filter(v=>!v.archivado && v.nombreCliente).sort((a,b)=>saldo(b)-saldo(a));
  box.innerHTML = ls.length ? `<div class="cl-grid">${ls.map(v=>{ const vta = Number(v.precio_venta||0), cob = pagado(v), pct = vta?Math.min(100,Math.round(cob/vta*100)):0;
    return `<div class="cl" onclick="abrirDetalle('${v.id}')">
      <div class="cl-cab"><span class="pp-av">${esc(v.nombreCliente.charAt(0).toUpperCase())}</span><div class="min-w-0 flex-1"><p class="cl-n">${esc(v.nombreCliente)}</p><p class="hp-s">${(v.vehiculo?esc(v.vehiculo):(v.deseoCliente?'Busca '+esc(v.deseoCliente):'Buscando carro'))}</p></div>${pillEstado(v)}</div>
      <div class="fc-nums"><div><small>Precio</small><b class="num">${vta?money(vta):'—'}</b></div><div><small>Pagado</small><b class="num ok">${money(cob)}</b></div><div><small>Falta</small><b class="num ${saldo(v)?'wn':''}">${vta?money(saldo(v)):'—'}</b></div></div>
      ${vta?`<div class="fc-bar"><i style="width:${pct}%"></i></div>`:''}
      <div class="cl-acc" onclick="event.stopPropagation()">${v.telefonoCliente?`<a class="btn-g px-3 py-2" href="https://wa.me/${telDe(v)}" target="_blank" rel="noopener">${ico("chat",14)} WhatsApp</a><button class="btn-p px-3 py-2" onclick="estadoCuenta('${v.id}')">Estado de cuenta</button>`:`<span class="t-xs">Sin teléfono registrado</span>`}<button class="btn-g px-3 py-2" onclick="abrirAbono('${v.id}')">Abonar</button></div>
    </div>`; }).join('')}</div>` : `<div class="vacio"><p class="t-md">Todavía no hay clientes con carros activos.</p></div>`;
}
function pintarLlegadas(){
  const box = document.getElementById('llegPag'); if(!box) return;
  const act = autos.filter(v=>!v.archivado && v.vehiculo);
  const conEta = act.filter(v=>etaInfo(v)).sort((a,b)=>etaInfo(a).d-etaInfo(b).d);
  const sinEta = act.filter(v=>!v.eta && ['Ganado en subasta','En camino'].includes(estadoDe(v).t));
  const pais = act.filter(v=>['En el país','Liberado'].includes(estadoDe(v).t));
  const fila = (v, der) => `<div class="hp-f" onclick="abrirDetalle('${v.id}')"><div class="min-w-0 flex-1"><p class="hp-t">${esc(v.vehiculo)}</p><p class="hp-s">${esc(v.nombreCliente||'Stock')} · ${esc(estadoDe(v).t)}${atraso(v)?` · <b class="hp-w">${atraso(v)} días sin avance</b>`:''}</p></div>${der}</div>`;
  const editable = puedeLogistica();
  box.innerHTML = `<div class="hp">
    <div class="hp-c"><p class="hp-ct">Vienen en camino <span>${conEta.length}</span></p>${conEta.map(v=>fila(v, `<span class="hp-a ${etaInfo(v).tarde?'p':'w'}">${etaInfo(v).f}</span>`)).join('') || '<p class="hp-s py-3">Ningún carro tiene fecha estimada todavía.</p>'}</div>
    <div class="hp-c"><p class="hp-ct">Sin fecha estimada <span>${sinEta.length}</span></p>${sinEta.map(v=>fila(v, editable?`<label class="hp-fecha" onclick="event.stopPropagation()"><input type="date" onchange="ponEta('${v.id}',this.value)"><span>Poner fecha</span></label>`:'')).join('') || '<p class="hp-s py-3">Todos los carros en camino tienen fecha.</p>'}</div>
    <div class="hp-c"><p class="hp-ct">Ya en el país <span>${pais.length}</span></p>${pais.map(v=>fila(v,'<span class="hp-a w">En el país</span>')).join('') || '<p class="hp-s py-3">Ninguno por ahora.</p>'}</div>
  </div>`;
}
window.ponEta = async function(id, eta){
  if(!eta || !puedeLogistica()) return;
  try{ await updateDoc(doc(db,"vehiculos",id), { eta }); registrar('eta', id, `Puso llegada estimada: ${eta}`); toast("Fecha de llegada guardada."); }catch(e){ toast("No se pudo: "+(e.code||e.message),"err"); }
};

/* ════════ FINANZAS DE LA EMPRESA: resumen del mes ════════ */
const CAT_GASTO = ["Planilla","Local y servicios","Publicidad","Combustible y transporte","Trámites","Comisiones","Otros"];
const mesDe = x => { const t = ms_(x); return t ? new Date(t).toLocaleDateString('en-CA',{timeZone:'America/El_Salvador'}).slice(0,7) : ''; };
const nombreMes = m => { const [y,mm] = m.split('-').map(Number); const t = new Date(y, mm-1, 15).toLocaleDateString('es-SV',{month:'long', year:'numeric'}).replace(' de ',' '); return t.charAt(0).toUpperCase()+t.slice(1); };
const sumarMes = (m, d) => { const [y,mm] = m.split('-').map(Number); const t = new Date(y, mm-1+d, 15); return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0'); };
// Fecha de venta: cuando se marcó "Entregar el vehículo", o cuando se archivó
function fechaVenta(v){
  if(!Number(v.precio_venta)) return null;
  const te = defT(v).find(t=> /entregar el veh/i.test(t.t));
  const st = te && v.tareas?.[te.k];
  if(st?.ok && st.fecha) return st.fecha;
  return v.archivado ? (v.fecha_cierre || null) : null;
}
function gastosDelMes(m){
  return gastosEmp.filter(g=>{
    if(g.fijo){ const ini = String(g.fecha||'').slice(0,7); return ini && ini<=m && (!g.fin || m<=g.fin); }
    return String(g.fecha||'').slice(0,7)===m;
  });
}
function resumenMes(m){
  const todos = autos;   // activos y archivados (sin la papelera)
  const vendidos = todos.filter(v=> mesDe(fechaVenta(v))===m);
  const ventas = vendidos.reduce((s,v)=> s+Number(v.precio_venta||0), 0);
  const costoV = vendidos.reduce((s,v)=> s+costosDe(v).total, 0);
  const gastos = gastosDelMes(m).reduce((s,g)=> s+Number(g.monto||0), 0);
  const entro = todos.reduce((s,v)=> s+(v.abonos||[]).filter(a=>mesDe(a.fecha)===m).reduce((x,a)=>x+Number(a.monto||0),0), 0);
  return { vendidos, ventas, costoV, ganCarros: ventas-costoV, gastos, neta: ventas-costoV-gastos, entro };
}
window.cambiarMes = d => { mesFin = sumarMes(mesFin, d); pintarFinMes(); };
function pintarFinMes(){
  const box = document.getElementById('finMes'); if(!box || !verFin()) return;
  const r = resumenMes(mesFin), hoyM = new Date().toISOString().slice(0,7);
  const activos = autos.filter(v=>!v.archivado && !fechaVenta(v));
  const invertido = activos.reduce((s,v)=> s+costosDe(v).total, 0);
  const teDeben = autos.filter(v=>!v.archivado).reduce((s,v)=> s+saldo(v), 0);
  const meses = Array.from({length:6},(_,i)=> sumarMes(mesFin, i-5)).map(m=>({ m, n:resumenMes(m).neta }));
  const max = Math.max(1, ...meses.map(x=>Math.abs(x.n)));
  const gs = gastosDelMes(mesFin).sort((a,b)=> String(b.fecha).localeCompare(String(a.fecha)));
  const tile = (lbl, val, cls='', sub='') => `<div class="fm-t ${cls}"><p class="fm-l">${lbl}</p><p class="fm-v num">${val}</p>${sub?`<p class="fm-s">${sub}</p>`:''}</div>`;
  box.innerHTML = `<div class="fm">
    <div class="fm-cab">
      <div><p class="ceja" style="margin:0">Resumen del mes</p><h2 class="fm-mes">${nombreMes(mesFin)}</h2></div>
      <div class="fm-nav"><button class="pe-ib" onclick="cambiarMes(-1)" aria-label="Mes anterior">${ico('flecha',16,2)}</button>
        <button class="pe-ib" onclick="cambiarMes(1)" ${mesFin>=hoyM?'disabled':''} aria-label="Mes siguiente">${ico('flecha',16,2)}</button></div>
    </div>
    <div class="fm-hero ${r.neta<0?'neg':''}"><p class="fm-l">Utilidad neta</p><p class="fm-big num">${money(r.neta)}</p>
      <p class="fm-s">${r.vendidos.length} carro${r.vendidos.length===1?'':'s'} vendido${r.vendidos.length===1?'':'s'} · ganancia de carros ${money(r.ganCarros)} − gastos de la empresa ${money(r.gastos)}</p></div>
    <div class="fm-grid">
      ${tile('Ventas del mes', money(r.ventas), '', r.vendidos.map(v=>esc(v.vehiculo||'Carro')).slice(0,3).join(' · ') || 'Sin ventas cerradas')}
      ${tile('Entró de clientes', money(r.entro), 'ok', 'Abonos recibidos este mes')}
      ${tile('Gastos de la empresa', money(r.gastos), 'wn', `${gs.length} gasto${gs.length===1?'':'s'}`)}
      ${tile('Te deben', money(teDeben), '', 'Saldo de clientes, carros activos')}
      ${tile('Invertido sin vender', money(invertido), '', `${activos.length} carro${activos.length===1?'':'s'} en proceso`)}
    </div>
    ${meses.every(x=>!x.n) ? `<p class="fm-vacio">Aquí vas a ver la utilidad neta de los últimos 6 meses, conforme se vendan carros y se registren gastos.</p>` : ''}
    <div class="fm-bars${meses.every(x=>!x.n)?' hidden':''}" aria-label="Utilidad neta de los últimos 6 meses">${meses.map(x=>`<div class="fm-b${x.m===mesFin?' on':''}"><span class="num">${x.n?money(x.n).replace('$-','-$'):''}</span><i class="${x.n<0?'neg':''}" style="height:${Math.max(3, Math.round(Math.abs(x.n)/max*100))}%"></i><small>${nombreMes(x.m).slice(0,3)}</small></div>`).join('')}</div>
    <div class="fm-gastos">
      <div class="fm-gc"><p class="t-md">Gastos de la empresa</p><span class="t-xs">${nombreMes(mesFin)}</span></div>
      ${gs.map(g=>`<div class="co-f"><span class="flex-1 min-w-0"><span class="truncate block">${esc(g.concepto)}</span><span class="t-xs">${esc(g.categoria||'Otros')}${g.fijo?' · <b class="fm-fijo">fijo mensual</b>':' · '+fch(ms_(g.fecha))}</span></span><b class="num">${money(g.monto)}</b>
        <button class="pe-ib" title="${g.fijo?'Dejar de repetir o borrar':'Borrar'}" onclick="quitarGastoEmp('${g.id}')">${ico('cerrar',12,2)}</button></div>`).join('') || '<p class="t-xs py-2">Sin gastos registrados este mes.</p>'}
      <div class="fm-add">
        <input id="geCon" class="inp" placeholder="Concepto: planilla, luz, Facebook Ads…">
        <select id="geCat" class="inp">${CAT_GASTO.map(c=>`<option>${c}</option>`).join('')}</select>
        <input id="geMon" type="number" inputmode="decimal" class="inp" placeholder="$ monto">
        <input id="geFec" type="date" class="inp" value="${mesFin===hoyM ? new Date().toLocaleDateString('en-CA',{timeZone:'America/El_Salvador'}) : mesFin+'-01'}">
        <label class="fm-chk"><input type="checkbox" id="geFijo"> Se repite cada mes</label>
        <button class="btn-p px-4 py-2.5" onclick="addGastoEmp()">Agregar gasto</button>
      </div>
    </div>
  </div>`;
}
window.addGastoEmp = async function(){
  if(!verFin()) return;
  const c = document.getElementById('geCon').value.trim(), m = Number(document.getElementById('geMon').value), f = document.getElementById('geFec').value;
  if(!c || !m || !f){ toast("Escribe el concepto, el monto y la fecha.","warn"); return; }
  const g = { concepto:c, categoria:document.getElementById('geCat').value, monto:m, fecha:f, fijo:document.getElementById('geFijo').checked, por:yo.usuario, creado:new Date().toISOString() };
  try{ await addDoc(collection(db,"gastosEmpresa"), g); registrar('gastoEmpresa', null, `Agregó gasto de la empresa: ${c} ${money(m)}${g.fijo?' (fijo mensual)':''}`); toast("Gasto agregado."); }
  catch(e){ toast("No se pudo guardar: "+(e.code||e.message),"err"); }
};
window.quitarGastoEmp = async function(id){
  const g = gastosEmp.find(x=>x.id===id); if(!g) return;
  if(g.fijo){
    const r = await dialogo({ titulo:'Gasto fijo mensual', texto:`<b>${esc(g.concepto)}</b> · ${money(g.monto)} cada mes.<br>¿Dejar de contarlo desde <b>${nombreMes(mesFin)}</b>, o borrarlo de todos los meses?`, ok:'Dejar de repetir', cancelar:'Cancelar' });
    if(!r) return;
    const fin = sumarMes(mesFin, -1);
    try{ if(fin < String(g.fecha).slice(0,7)) await deleteDoc(doc(db,"gastosEmpresa",id)); else await updateDoc(doc(db,"gastosEmpresa",id), { fin });
      registrar('gastoEmpresa', null, `Dejó de repetir: ${g.concepto}`); toast("Listo."); }catch(e){ toast("No se pudo: "+(e.code||e.message),"err"); }
    return;
  }
  const r = await dialogo({ titulo:'¿Borrar este gasto?', texto:`<b>${esc(g.concepto)}</b> · ${money(g.monto)}`, ok:'Borrar', peligro:true });
  if(!r) return;
  try{ await deleteDoc(doc(db,"gastosEmpresa",id)); registrar('gastoEmpresa', null, `Borró gasto de la empresa: ${g.concepto} ${money(g.monto)}`); toast("Gasto borrado."); }
  catch(e){ toast("No se pudo: "+(e.code||e.message),"err"); }
};

/* ════════ HISTORIAL: quién hizo qué y cuándo ════════ */
window.cargarHistorial = async function(id){
  const box = document.getElementById('hist-'+id); if(!box) return;
  try{
    const sn = await getDocs(query(collection(db,"historial"), where("carro","==",id)));
    const ls = sn.docs.map(d=>d.data()).sort((a,b)=> String(b.fecha).localeCompare(String(a.fecha))).slice(0,80);
    box.innerHTML = ls.length ? ls.map(h=>`<div class="hi"><span class="hi-d"></span><div class="min-w-0"><p>${esc(h.texto)}</p><p class="t-xs">${esc(nombreU(h.por))} · ${new Date(h.fecha).toLocaleString('es-SV',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}</p></div></div>`).join('')
      : `<p class="t-xs py-2">Todavía no hay cambios anotados. Desde hoy se anota todo lo importante.</p>`;
  }catch(e){ box.innerHTML = `<p class="t-xs py-2">No se pudo cargar (${esc(e.code||e.message)}).</p>`; }
};
function registrar(tipo, carro, texto){
  if(!yo) return;
  addDoc(collection(db,"historial"), { tipo, carro:carro||null, texto, por:yo.usuario, fecha:new Date().toISOString() }).catch(()=>{});
}
/* ════════ DIÁLOGO PROPIO (reemplaza las ventanitas del navegador) ════════ */
function dialogo({ titulo, texto='', campos=[], ok='Guardar', cancelar='Cancelar', peligro=false }){
  return new Promise(res=>{
    const ov = document.createElement('div'); ov.className = 'dlg-ov';
    ov.innerHTML = `<form class="dlg" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <h3 class="dlg-t">${esc(titulo)}</h3>${texto?`<p class="dlg-x">${texto}</p>`:''}
      ${campos.map((c,i)=>`<label class="campo"><span class="lbl">${esc(c.label)}</span>
        ${c.prefijo?`<div class="dlg-pre"><span>${esc(c.prefijo)}</span>`:''}<input class="inp" id="dlg-${i}" type="${c.type||'text'}" ${c.type==='number'?'inputmode="decimal" step="any"':''} value="${esc(c.value??'')}" placeholder="${esc(c.placeholder||'')}" autocomplete="off">${c.prefijo?'</div>':''}
        ${c.hint?`<small class="t-xs">${c.hint}</small>`:''}</label>`).join('')}
      <p class="dlg-err" id="dlg-err"></p>
      <div class="dlg-acc">${cancelar?`<button type="button" class="btn-g px-4 py-2.5" data-x>${esc(cancelar)}</button>`:''}<button type="submit" class="${peligro?'btn-g btn-d':'btn-p'} px-5 py-2.5">${esc(ok)}</button></div>
    </form>`;
    const fin = v => { ov.classList.add('sale'); setTimeout(()=>ov.remove(), 180); res(v); };
    ov.querySelector('[data-x]')?.addEventListener('click', ()=>fin(null));
    if(cancelar) ov.addEventListener('mousedown', e=>{ if(e.target===ov) fin(null); });
    ov.querySelector('form').addEventListener('submit', e=>{ e.preventDefault(); fin(campos.map((_,i)=>document.getElementById('dlg-'+i).value)); });
    ov.__error = t => { ov.querySelector('#dlg-err').textContent = t; };
    document.body.appendChild(ov);
    setTimeout(()=>{ const i = ov.querySelector('input'); if(i){ i.focus(); i.select?.(); } else ov.querySelector('[type=submit]').focus(); }, 30);
  });
}
// Pide un monto; devuelve número, '' (vacío) o null (canceló)
async function pedirMonto(titulo, texto, actual=''){
  while(true){
    const r = await dialogo({ titulo, texto, campos:[{ label:'Monto pagado', type:'number', prefijo:'$', value:actual, placeholder:'0.00', hint:'Si todavía no lo sabes, déjalo vacío y lo pones después.' }], ok:'Guardar' });
    if(r===null) return null;
    const v = String(r[0]).trim(); if(v==='') return '';
    const n = Number(v.replace(/[^\d.]/g,'')); if(!isNaN(n)) return n;
    toast("Escribe solo el número, por ejemplo 1250.","warn"); actual = v;
  }
}
const claveTemporal = n => (String(n||'yesica').normalize('NFD').replace(/[̀-ͯ]/g,'').split(' ')[0]) + '-' + Math.floor(1000 + Math.random()*9000);

/* ════════ ACCESO CON GOOGLE ════════ */
async function sembrarAccesos(){
  try{
    const sn = await getDocs(collection(db,"accesos"));
    const ya = {}; sn.forEach(d=>{ ya[d.id] = d.data().u; });
    for(const [h,u] of Object.entries(ACCESOS)) if(ya[h]!==u){ await setDoc(doc(db,"accesos",h), { u, por:yo.usuario, fecha:new Date().toISOString() }); ya[h] = u; }
    accesosMap = {}; Object.values(ya).forEach(u=> accesosMap[u] = true);
    // Ficha de cada persona con acceso, para que pueda entrar con Google sin esperar
    for(const u of new Set(Object.values(ya))) if(EQUIPO[u] && !usersData[u])
      await setDoc(doc(db,"usuarios",u), { nombre:EQUIPO[u].nombre, admin:!!EQUIPO[u].admin, areas:[], creadoPor:yo.usuario, creado:new Date().toISOString() }, { merge:true });
    pintarUsers();
  }catch(e){ console.warn("accesos:", e.code||e.message); }
}
window.ponerCorreo = async function(u){
  if(!yo?.admin) return;
  const nom = EQUIPO[u]?.nombre || u;
  const r = await dialogo({ titulo:`Correo de Google de ${nom}`, texto:'Con este correo va a entrar tocando "Entrar con Google". El correo no se guarda a la vista: solo una huella cifrada.',
    campos:[{ label:'Correo', type:'email', placeholder:'nombre@gmail.com' }], ok:'Autorizar' });
  if(!r) return; const e = r[0].trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)){ toast("Ese correo no se ve bien.","warn"); return; }
  try{
    await setDoc(doc(db,"accesos",await hashCorreo(e)), { u, por:yo.usuario, fecha:new Date().toISOString() });
    if(!usersData[u]) await setDoc(doc(db,"usuarios",u), { nombre:nom, admin:!!EQUIPO[u]?.admin, areas:[], creadoPor:yo.usuario, creado:new Date().toISOString() }, { merge:true });
    accesosMap[u] = true; registrar('cuenta', null, `Autorizó el correo de Google de ${nom}`); pintarUsers();
    toast(`${nom} ya puede entrar con Google.`);
  }catch(err){ toast("No se pudo: "+(err.code||err.message),"err"); }
};

/* ════════ CUENTAS: las crea un admin ════════ */
window.crearCuenta = async function(u){
  if(!yo?.admin) return;
  const nom = EQUIPO[u]?.nombre || u;
  const r = await dialogo({ titulo:`Crear la cuenta de ${nom}`, texto:'Dale esta contraseña temporal. La primera vez que entre, el sistema le va a pedir que ponga una suya.',
    campos:[{ label:'Contraseña temporal', value:claveTemporal(nom), hint:'Mínimo 6 caracteres.' }], ok:'Crear cuenta' });
  if(!r) return; const clave = r[0].trim(); if(clave.length<6){ toast("Mínimo 6 caracteres.","warn"); return; }
  try{
    try{ await createUserWithEmailAndPassword(authCrear(), u+"@yesica.local", clave); await signOut(authCrear()); }
    catch(e){ if(e.code!=="auth/email-already-in-use") throw e;
      toast(`${nom} ya tenía acceso. Si no recuerda su contraseña, usa "Reiniciar contraseña".`,"warn"); }
    await setDoc(doc(db,"usuarios",u), { nombre:nom, admin:!!EQUIPO[u]?.admin, areas:[], debeCambiar:true, creadoPor:yo.usuario, creado:new Date().toISOString() }, { merge:true });
    registrar('cuenta', null, `Creó la cuenta de ${nom}`);
    await dialogo({ titulo:'Cuenta creada', texto:`Mándale esto a <b>${esc(nom)}</b>:<br><br>Usuario: <b>${esc(nom)}</b><br>Contraseña temporal: <b class="mono">${esc(clave)}</b>`, ok:'Listo', cancelar:null });
  }catch(e){ toast("No se pudo crear la cuenta: "+(e.code||e.message),"err"); }
};
window.reiniciarClave = async function(u){
  if(!yo?.admin) return;
  const nom = nombreU(u);
  const r = await dialogo({ titulo:`Reiniciar la contraseña de ${nom}`, texto:'El robot la cambia en unos minutos. Al entrar, le va a pedir que ponga una nueva.',
    campos:[{ label:'Contraseña temporal', value:claveTemporal(nom) }], ok:'Reiniciar' });
  if(!r) return; const clave = r[0].trim(); if(clave.length<6){ toast("Mínimo 6 caracteres.","warn"); return; }
  try{ await setDoc(doc(db,"cuentas",u), { clave, por:yo.usuario, fecha:new Date().toISOString() });
    registrar('cuenta', null, `Pidió reiniciar la contraseña de ${nom}`);
    toast(`Listo. En unos minutos ${nom} podrá entrar con: ${clave}`); }
  catch(e){ toast("No se pudo: "+(e.code||e.message),"err"); }
};
async function pedirCambioClave(){
  window.__cambiandoClave = true;
  let txt = 'Por seguridad, pon una contraseña que solo tú sepas. Mínimo 6 caracteres.';
  while(true){
    const r = await dialogo({ titulo:`Hola ${(yo.nombre||'').split(' ')[0]}, crea tu contraseña`, texto:txt,
      campos:[{ label:'Nueva contraseña', type:'password' },{ label:'Repítela', type:'password' }], ok:'Guardar', cancelar:null });
    const [a,b] = r||['',''];
    if(a.length<6){ txt = '⚠️ Debe tener mínimo 6 caracteres.'; continue; }
    if(a!==b){ txt = '⚠️ No coinciden. Escríbela igual las dos veces.'; continue; }
    try{ await updatePassword(auth.currentUser, a); await updateDoc(doc(db,"usuarios",yo.usuario), { debeCambiar:false }); toast("Contraseña guardada."); break; }
    catch(e){ if(e.code==='auth/requires-recent-login'){ toast("Por seguridad, vuelve a entrar con la contraseña temporal.","warn"); signOut(auth); break; }
      txt = '⚠️ No se pudo guardar: '+(e.code||e.message); }
  }
  window.__cambiandoClave = false;
}
window.togPerm = async function(u, campo, on){
  if(!yo?.admin) return;
  const txt = { crear:["ya puede","ya no puede","agregar y editar carros"], cobros:["ya puede","ya no puede","ver y registrar cobros"], verFin:["ya puede","ya no puede","ver finanzas"] }[campo];
  try{ await setDoc(doc(db,"usuarios",u), { [campo]:on }, { merge:true }); registrar('permiso', null, `${on?'Dio':'Quitó'} «${txt[2]}» a ${nombreU(u)}`); toast(`${nombreU(u)}: ${on?txt[0]:txt[1]} ${txt[2]}`); }
  catch(e){ toast("Error al guardar permiso.","err"); }
};
window.togCrear = async function(u, on){
  if(!yo?.admin) return;
  try{ await setDoc(doc(db,"usuarios",u), { crear:on }, { merge:true }); toast(`${nombreU(u)}: ${on?"ya puede":"ya no puede"} agregar carros`); }
  catch(e){ toast("Error al guardar permiso.","err"); }
};
window.setVenta = async function(id, val){
  if(!puedeCrear()){ toast("No tienes permiso para cambiar el precio.","err"); return; }
  const n = Number(val); if(isNaN(n)) return;
  try{ await updateDoc(doc(db,"vehiculos",id), { precio_venta:n }); registrar('precio', id, `Cambió el precio de venta a ${money(n)}`); toast("Precio actualizado."); }catch(e){ toast("Error.","err"); }
};

window.addAbono = async function(id){
  if(!verCobros()){ toast("No tienes permiso para registrar cobros.","err"); return; }
  const m = Number(document.getElementById('abMonto').value);
  const nota = document.getElementById('abNota').value;
  if(!m || m<=0){ toast("Escribe un monto válido.","warn"); return; }
  const v = autos.find(a=>a.id===id);
  const abonos = [ ...(v.abonos||[]), { monto:m, nota, por:yo.usuario, fecha:new Date().toISOString() } ];
  try{ await updateDoc(doc(db,"vehiculos",id), { abonos }); registrar('abono', id, `Registró abono de ${money(m)}${nota?' ('+nota+')':''}`); toast("Abono de "+money(m)+" registrado."); }
  catch(e){ toast("No se pudo registrar.","err"); }
};

window.editAbono = async function(id, i){
  if(!verCobros()){ toast("No tienes permiso para cambiar cobros.","err"); return; }
  const v = autos.find(a=>a.id===id); const ab = v?.abonos?.[i]; if(!ab) return;
  const r = await dialogo({ titulo:'Editar abono', texto:`Registrado el ${fch(ab.fecha)}. Para borrarlo, deja el monto en 0.`,
    campos:[{ label:'Monto', type:'number', prefijo:'$', value:ab.monto }, { label:'Nota', value:ab.nota||'', placeholder:'Ej. primer abono' }] });
  if(r===null) return;
  const m = Number(String(r[0]).replace(/[^\d.]/g,''));
  const lista = [...(v.abonos||[])];
  if(!m){
    if(!await dialogo({ titulo:'¿Borrar este abono?', texto:`Se quita el abono de <b>${money(ab.monto)}</b> y vuelve a sumarse a lo que falta cobrar.`, ok:'Borrar', peligro:true })) return;
    lista.splice(i,1);
  } else lista[i] = { ...ab, monto:m, nota:String(r[1]||'').trim(), editadoPor:yo.usuario, editado:new Date().toISOString() };
  try{ await updateDoc(doc(db,"vehiculos",id), { abonos:lista });
    registrar('abono', id, !m ? `Borró un abono de ${money(ab.monto)}` : `Cambió un abono de ${money(ab.monto)} a ${money(m)}`);
    toast(!m ? "Abono borrado." : "Abono actualizado."); }
  catch(e){ toast("No se pudo guardar: "+(e.code||e.message),"err"); }
};

window.archivar = async function(id, val){
  try{ await updateDoc(doc(db,"vehiculos",id), { archivado:val, ...(val?{fecha_cierre:new Date().toISOString()}:{}) }); registrar('archivo', id, val?'Archivó el carro':'Reactivó el carro'); cerrar(); toast(val?"Unidad archivada.":"Unidad reactivada."); }
  catch(e){ toast("Error.","err"); }
};

window.eliminar = async function(id){
  if(!yo?.admin){ toast("Solo un administrador puede eliminar unidades.","err"); return; }
  const v = autos.find(a=>a.id===id); if(!v) return;
  const r = await dialogo({ titulo:'¿Mandar a la papelera?', texto:`<b>${esc(v.vehiculo||'Sin nombre')}</b>${v.nombreCliente?' · '+esc(v.nombreCliente):''}<br>Deja de salir en todas partes. Lo puedes recuperar desde <b>Archivo → Papelera</b>.`, ok:'Mandar a la papelera', peligro:true });
  if(!r) return;
  try{ await updateDoc(doc(db,"vehiculos",id), { eliminado:true, eliminadoPor:yo.usuario, eliminadoFecha:new Date().toISOString() });
    registrar('papelera', id, `Mandó a la papelera ${v.vehiculo||'un carro'}`); cerrar(); toast("Enviado a la papelera."); }
  catch(e){ toast("No se pudo: "+(e.code||e.message),"err"); }
};
window.restaurar = async function(id){
  if(!yo?.admin) return;
  const v = papelera.find(a=>a.id===id); if(!v) return;
  try{ await updateDoc(doc(db,"vehiculos",id), { eliminado:deleteField(), eliminadoPor:deleteField(), eliminadoFecha:deleteField() });
    registrar('papelera', id, `Recuperó ${v.vehiculo||'un carro'} de la papelera`); toast("Recuperado."); }
  catch(e){ toast("No se pudo: "+(e.code||e.message),"err"); }
};
window.borrarDefinitivo = async function(id){
  if(!yo?.admin) return;
  const v = papelera.find(a=>a.id===id); if(!v) return;
  const r = await dialogo({ titulo:'Borrar para siempre', texto:`<b>${esc(v.vehiculo||'Sin nombre')}</b> se borra con todas sus tareas, abonos y costos. <b>No se puede deshacer.</b><br><br>Escribe <b>BORRAR</b> para confirmar.`, campos:[{ label:'Confirmación', placeholder:'BORRAR' }], ok:'Borrar para siempre', peligro:true });
  if(!r) return; if(r[0].trim().toUpperCase()!=='BORRAR'){ toast("No se borró: escribe BORRAR para confirmar.","warn"); return; }
  try{ await deleteDoc(doc(db,"vehiculos",id)); deleteDoc(doc(db,"finanzas",id)).catch(()=>{});
    registrar('papelera', null, `Borró para siempre ${v.vehiculo||'un carro'}`); toast("Borrado para siempre."); }
  catch(e){ toast("No se pudo: "+(e.code||e.message),"err"); }
};

window.avisarWhats = function(area, tarea, veh, vin){
  const tt = [...T_ENC,...T_STK].find(x=>x.k===area);
  const msg = `🚨 *IMPORTACIONES YESICA*\nHola *${tt?quienes(tt):quienes(area)}*, tienes pendiente:\n\n📌 *${tarea}*\n🚗 ${veh||'(carro por asignar)'} ${vin?'('+vin+')':''}\n\nPor favor márcala en el sistema cuando la completes. ¡Gracias!`;
  window.open("https://api.whatsapp.com/send?text="+encodeURIComponent(msg), "_blank");
};

window.crearUnidad = async function(){
  if(!puedeCrear()){ toast("No tienes permiso para agregar carros. Pídeselo a un admin.","err"); return; }
  const b = document.getElementById('btnCrear');
  const veh = document.getElementById('fVeh').value.trim();
  const enc = tipoNuevo==="Encargo";
  const nomCli = document.getElementById('nCli').value.trim();
  const desCli = document.getElementById('dCli').value.trim();

  if(enc && !nomCli){ toast("Escribe el nombre del cliente.","warn"); return; }
  if(enc && !veh && !desCli){ toast("Escribe qué carro busca el cliente.","warn"); return; }
  if(!enc && !veh){ toast("Escribe el vehículo que compraste.","warn"); return; }

  b.disabled = true; b.innerText = "Guardando…";
  const nuevo = {
    tipoProceso: tipoNuevo,
    nombreCliente: enc ? nomCli : "",
    telefonoCliente: enc ? document.getElementById('tCli').value.trim() : "",
    deseoCliente: enc ? desCli : "",
    vehiculo: veh,
    vin: document.getElementById('fVin').value.trim().toUpperCase(),
    plataforma: document.getElementById('fPlat').value,
    precio_venta: Number(document.getElementById('fVenta').value)||0,
    abonos: (enc && Number(document.getElementById('aCli').value)>0)
      ? [{ monto:Number(document.getElementById('aCli').value), nota:"Abono de inicio de proceso", por:yo.usuario, fecha:new Date().toISOString() }] : [],
    tareas: {},
    archivado: false,
    creadoPor: yo.usuario,
    fecha_registro: new Date().toISOString()
  };
  const finNueva = { costo_subasta: Number(document.getElementById('fCosto').value)||0 };
  if(window.__cotNueva){ finNueva.cotizacion = window.__cotNueva; window.__cotNueva = null; }
  // Firestore guarda primero en el teléfono y luego sincroniza: no hay que esperar al servidor
  const ref = doc(collection(db,"vehiculos"));
  setDoc(ref, nuevo).catch(e=> toast("No se pudo guardar en el servidor: "+(e.code||e.message)+". Revisa tu internet.","err"));
  if(finNueva.costo_subasta || finNueva.cotizacion) guardarFin(ref.id, finNueva).catch(()=>{});
  registrar('carro', ref.id, `Registró ${veh || ('encargo de '+nomCli)}`);
  toast(veh ? "Carro registrado con su lista de tareas." : "Cliente registrado. Asígnale el carro cuando se gane.");
  const ff = document.getElementById('fFoto');
  if(veh && ff && ff.files && ff.files[0]) subirPortadaArchivo(ref.id, ff.files[0]);
  if(ff){ ff.value = ""; verFotoNueva(ff); }
  ["fVeh","fVin","fCosto","fVenta","nCli","tCli","dCli"].forEach(i=> document.getElementById(i).value="");
  document.getElementById('aCli').value = "100";
  b.disabled = false; setTipo(tipoNuevo);
  ir('flota');
  abrirCuandoExista(ref.id);
};
function abrirCuandoExista(id, intentos=20){
  if(autos.some(a=>a.id===id)) { abrirDetalle(id); return; }
  if(intentos>0) setTimeout(()=>abrirCuandoExista(id, intentos-1), 100);
}

/* ════════ AVISOS POR TELEGRAM ════════
   Llegan aunque la persona tenga todo cerrado. Los envía el robot de GitHub Actions. */
let cfgRemota = {};      // config/notificaciones — la comparte la web con el robot
let tgToken   = "";      // config/telegram — token del bot

const escHtml = s => String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

async function enviarTelegram(chatId, textoHtml){
  if(!tgToken || !chatId) return false;
  try{
    const r = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
      method:"POST", headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({ chat_id:String(chatId), text:textoHtml, parse_mode:"HTML" })
    });
    const d = await r.json();
    if(!d.ok) console.warn("Telegram:", d.description);
    return !!d.ok;
  }catch(e){ console.warn("Telegram falló:", e.message); return false; }
}

// ── Estado del robot ──
function minutosDesdeRevision(){
  if(!cfgRemota.ultimaRevision) return null;
  return Math.round((Date.now() - cfgRemota.ultimaRevision)/60000);
}
function robotVivo(){
  const m = minutosDesdeRevision();
  return m !== null && m < 20;     // debería revisar cada 5 min
}
function textoRobot(){
  const m = minutosDesdeRevision();
  const est = cfgRemota.ultimoEstado ? ` · ${cfgRemota.ultimoEstado}` : "";
  if(m === null) return "aún no ha corrido — revisa el workflow y los secretos en GitHub";
  if(m < 2)  return "revisó hace un momento" + est;
  if(m < 60) return `revisó hace ${m} min` + est;
  return `revisó hace ${Math.round(m/60)} h — puede estar detenido`;
}

// ── Conectar el bot (solo admin, una vez para todo el equipo) ──
window.guardarTokenTG = async function(){
  const t = (document.getElementById('tgTok')?.value || "").trim();
  if(!t.includes(":") || t.length < 25){ toast("Ese token no parece válido.","warn"); return; }
  try{
    const r = await fetch(`https://api.telegram.org/bot${t}/getMe`);
    const d = await r.json();
    if(!d.ok){ toast("Telegram rechazó ese token.","err"); return; }
    await setDoc(doc(db,"config","telegram"), { token:t, bot:d.result.username }, { merge:true });
    toast(`Bot @${d.result.username} conectado.`);
  }catch(e){ toast("No se pudo verificar el token.","err"); }
};

// ── Vinculación de cada persona ──
const miCodigoTG = () => usersData[yo?.usuario]?.tgCode || "";
const miChatTG   = () => usersData[yo?.usuario]?.telegram || "";

window.crearCodigoTG = async function(){
  const code = `vincular-${yo.usuario}-${Math.random().toString(36).slice(2,6)}`;
  await updateDoc(doc(db,"usuarios",yo.usuario), { tgCode:code });
  toast("Código listo. Envíaselo al bot en Telegram.");
};

window.copiarCodigoTG = async function(){
  const c = miCodigoTG(); if(!c) return;
  try{ await navigator.clipboard.writeText(c); toast("Copiado: "+c); }
  catch(e){ prompt("Copia este código y envíaselo al bot:", c); }
};

window.vincularTG = async function(){
  const code = miCodigoTG();
  if(!tgToken){ toast("El bot no está conectado todavía. Pídeselo al administrador.","warn"); return; }
  if(!code){ toast("Primero genera tu código.","warn"); return; }
  toast("Buscando tu mensaje en Telegram…","warn");
  try{
    const r = await fetch(`https://api.telegram.org/bot${tgToken}/getUpdates?limit=100`);
    const d = await r.json();
    if(!d.ok){ toast("Error del bot: "+(d.description||""),"err"); return; }
    const hit = (d.result||[]).reverse().find(u =>
      (u.message?.text||"").toLowerCase().includes(code.toLowerCase()));
    if(!hit){
      toast("No encontré tu mensaje. Envíale el código al bot y vuelve a intentar.","warn");
      return;
    }
    await updateDoc(doc(db,"usuarios",yo.usuario), {
      telegram: String(hit.message.chat.id),
      telegramNombre: hit.message.from?.first_name || ""
    });
    toast("Telegram vinculado correctamente.");
  }catch(e){ toast("No se pudo vincular: "+e.message,"err"); }
};

window.desvincularTG = async function(){
  if(!confirm("¿Desvincular tu Telegram? Dejarás de recibir avisos.")) return;
  await updateDoc(doc(db,"usuarios",yo.usuario), { telegram:"" });
  toast("Telegram desvinculado.","warn");
};

window.probarTG = async function(){
  const chat = miChatTG();
  if(!chat){ toast("Primero vincula tu Telegram.","warn"); return; }
  const ok = await enviarTelegram(chat,
    "🔔 <b>Prueba · Importaciones Yesica</b>\n\nSi ves esto en tu celular, tus avisos ya están funcionando. ✅");
  toast(ok ? "Enviado. Revisa Telegram." : "No se pudo enviar.", ok?"ok":"err");
};

/* ════════ NOTIFICACIONES ════════ */
const NK = "yesica_noti_cfg";
let ncfg = { on:false, minTareas:30, minClientes:15, clientesOn:true, soloHorario:true, hIni:7, hFin:20 };
let tmrTareas=null, tmrClientes=null, swReg=null;

(function(){ try{ ncfg = { ...ncfg, ...JSON.parse(localStorage.getItem(NK)||"{}") }; }catch(e){} })();
function guardarCfg(){ localStorage.setItem(NK, JSON.stringify(ncfg)); }

// El service worker es lo que permite avisos reales en Android/Chrome
(async function(){
  if(!('serviceWorker' in navigator)) return;
  try{ swReg = await navigator.serviceWorker.register('sw.js'); }
  catch(e){ console.warn('Service worker no disponible:', e.message); }
})();

const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
              (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
const esApp = window.navigator.standalone===true ||
              window.matchMedia('(display-mode: standalone)').matches;

// "si" = avisos del sistema | "ios" = hay que instalarla como app | "no" = solo avisos dentro de la página
function soporteSistema(){
  if(!("Notification" in window)) return esIOS && !esApp ? "ios" : "no";
  return "si";
}

function enHorario(){
  if(!ncfg.soloHorario) return true;
  const h = new Date().getHours();
  return h >= ncfg.hIni && h < ncfg.hFin;
}
function puedeAvisar(){ return ncfg.on && yo && enHorario(); }

// Pitido corto (funciona aunque el celular no soporte notificaciones)
function pitido(){
  try{
    const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
    const ctx = new AC(), o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.type='sine'; o.frequency.value=880;
    g.gain.setValueAtTime(.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(.25, ctx.currentTime+.02);
    g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime+.45);
    o.start(); o.stop(ctx.currentTime+.5);
    setTimeout(()=>ctx.close(), 900);
  }catch(e){}
}

// Aviso grande dentro de la página: el respaldo que SÍ funciona en todo celular
function bannerAviso(titulo, cuerpo){
  pitido();
  if(navigator.vibrate) { try{ navigator.vibrate([300,120,300]); }catch(e){} }
  document.getElementById('bannerNoti')?.remove();
  const d = document.createElement('div');
  d.id = "bannerNoti";
  d.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:300;padding:14px 16px;cursor:pointer;"+
    "background:var(--s2);color:var(--t1);border-bottom:1px solid var(--line-2);box-shadow:0 10px 30px -12px rgba(0,0,0,.8);"+
    "display:flex;align-items:center;gap:12px;animation:slideIn .3s ease";
  d.innerHTML = `<span style="color:var(--brand);display:flex">${ico("campana",20,1.7)}</span>
    <div style="flex:1;min-width:0">
      <p style="font-weight:600;font-size:13.5px;letter-spacing:-0.015em;margin:0">${esc(titulo)}</p>
      <p style="font-size:12px;color:var(--t2);margin:3px 0 0;white-space:pre-line">${esc(cuerpo)}</p>
    </div>
    <span style="font-weight:500;font-size:12px;opacity:.55">Ver</span>`;
  d.onclick = ()=>{ ir('mias'); d.remove(); };
  document.body.appendChild(d);
  setTimeout(()=>d.remove(), 25000);
}

async function lanzar(titulo, cuerpo, tag){
  // 1) Aviso del sistema (sale aunque estés en otra app), si el celular lo permite
  if(("Notification" in window) && Notification.permission==="granted"){
    const opts = { body:cuerpo, tag, renotify:true, vibrate:[300,120,300], badge:undefined };
    try{
      if(swReg && swReg.showNotification){ await swReg.showNotification(titulo, opts); return; }
      const n = new Notification(titulo, opts);
      n.onclick = ()=>{ window.focus(); ir('mias'); n.close(); };
      return;
    }catch(e){ /* algunos Android no dejan el constructor directo → cae al banner */ }
  }
  // 2) Respaldo: aviso dentro de la página, con sonido y vibración
  bannerAviso(titulo, cuerpo);
}

function contarMias(){
  let n=0; autos.filter(a=>!a.archivado).forEach(v=> n += pendientesMias(v).length); return n;
}

function avisoTareas(){
  if(!puedeAvisar()) return;
  const items=[];
  autos.filter(a=>!a.archivado).forEach(v=> pendientesMias(v).forEach(t=> items.push({v,t})));
  if(!items.length) return;
  const p = items[0];
  lanzar(
    `⏰ ${items.length} tarea${items.length>1?'s':''} sin marcar`,
    `${p.t.t}\n🚗 ${p.v.vehiculo||"Carro por asignar"}${items.length>1?`\n… y ${items.length-1} más`:''}`,
    "yesica-tareas"
  );
}
function avisoClientes(){
  if(!puedeAvisar() || !ncfg.clientesOn) return;
  if(!(puede('ventas') || puede('marketing'))) return;
  lanzar("💬 Contestar a clientes", "Revisa los chats y grupos de WhatsApp. No dejes mensajes sin responder.", "yesica-clientes");
}

function reiniciarTimers(){
  clearInterval(tmrTareas); clearInterval(tmrClientes);
  if(!ncfg.on) return;
  tmrTareas = setInterval(avisoTareas, Math.max(1,ncfg.minTareas)*60000);
  if(ncfg.clientesOn) tmrClientes = setInterval(avisoClientes, Math.max(1,ncfg.minClientes)*60000);
}

window.activarNotis = async function(){
  const sop = soporteSistema();
  if(sop === "si"){
    let p = Notification.permission;
    if(p === "default"){ try{ p = await Notification.requestPermission(); }catch(e){} }
    if(p !== "granted")
      toast("Sin permiso del sistema: te avisaré dentro de la página.","warn");
  } else if(sop === "ios"){
    toast("En iPhone: usa Compartir → “Añadir a inicio” para avisos fuera de la app.","warn");
  }
  ncfg.on = true; guardarCfg(); reiniciarTimers(); pintarCfgNotis();
  lanzar("🔔 Avisos activados",
    `Te recordaré tus tareas cada ${ncfg.minTareas} min${ncfg.clientesOn?` y contestar clientes cada ${ncfg.minClientes} min`:""}.`,
    "yesica-test");
};
window.apagarNotis = function(){ ncfg.on=false; guardarCfg(); reiniciarTimers(); pintarCfgNotis(); toast("Avisos apagados.","warn"); };
window.setCfg = async function(campo, val){
  if(campo==="clientesOn") ncfg.clientesOn = val;
  else if(campo==="soloHorario") ncfg.soloHorario = val;
  else ncfg[campo] = Math.max(0, Number(val)||0);
  guardarCfg(); reiniciarTimers(); pintarCfgNotis();
  // El admin define los tiempos que usa el robot
  if(yo?.admin){
    try{
      await setDoc(doc(db,"config","notificaciones"), {
        minTareas:ncfg.minTareas, minClientes:ncfg.minClientes,
        clientesOn:ncfg.clientesOn, soloHorario:ncfg.soloHorario,
        hIni:ncfg.hIni, hFin:ncfg.hFin
      }, { merge:true });
    }catch(e){ console.warn("no se pudo guardar la config del robot:", e.message); }
  }
};
window.probarNoti = function(){
  if(!ncfg.on){ toast("Primero activa los avisos.","warn"); return; }
  if(!enHorario()){ toast("Estás fuera del horario configurado.","warn"); return; }
  avisoTareas(); avisoClientes();
  setTimeout(()=>{ if(!contarMias()) lanzar("🔔 Prueba de aviso","Así se verán tus recordatorios.","yesica-test"); }, 300);
};

function pintarCfgNotis(){
  const c = document.getElementById('cfgNotis'); if(!c) return;
  const sop = soporteSistema();
  const permiso = ("Notification" in window) ? Notification.permission : "unsupported";
  const sistemaOk = sop==="si" && permiso==="granted";

  let nota = "";
  if(!ncfg.on) nota = "";
  else if(sistemaOk) nota = swReg
      ? "Avisos completos: te llegan aunque estés en otra app, mientras la página siga abierta en el navegador."
      : "Avisos del sistema activos. Deja esta página abierta en una pestaña.";
  else if(sop==="ios") nota = "<b style='color:var(--t1)'>iPhone:</b> toca Compartir en Safari y elige “Añadir a pantalla de inicio”. Abre la app desde ese ícono y vuelve a activar los avisos.";
  else if(permiso==="denied") nota = "Bloqueaste los avisos en este navegador. Actívalos desde el candado de la barra de dirección → Notificaciones → Permitir.";
  else nota = "Este navegador no da avisos del sistema; te aviso dentro de la página, con sonido y vibración.";

  const chatTG = miChatTG(), codeTG = miCodigoTG();
  const botName = cfgRemota.botName || "";

  const aviso = (color, texto) => `
    <div class="nota" style="--c:${color}">
      <span style="color:${color}">${ico('alerta',14,1.8)}</span>
      <p class="t-sm" style="line-height:1.55">${texto}</p>
    </div>`;

  const pushBox = `
    <div class="deep rounded-2xl p-4 mt-3">
      <div class="flex items-center justify-between gap-2 flex-wrap mb-3">
        <p class="t-md">Telegram</p>
        <span class="chip ${chatTG?'chip-ok':'chip-wn'}">${chatTG?'Vinculado':'Sin vincular'}</span>
      </div>

      ${!tgToken ? aviso('var(--warn)', `El bot todavía no está conectado.${yo?.admin?' Pega abajo el token que te dio BotFather.':' Pídeselo al administrador.'}`) : ""}

      ${chatTG ? `
        <p class="t-sm mb-3" style="line-height:1.55">Los avisos te llegan a Telegram${usersData[yo.usuario]?.telegramNombre?` como <b style="color:var(--t1)">${esc(usersData[yo.usuario].telegramNombre)}</b>`:""}, aunque tengas todo cerrado.</p>
        <div class="flex gap-2 flex-wrap">
          <button onclick="probarTG()" class="btn-p px-4 py-2">Probar aviso</button>
          <button onclick="desvincularTG()" class="btn-g px-3 py-2">Desvincular</button>
        </div>`
      : `
        <ol class="pasos">
          <li>Abre Telegram y busca el bot${botName?` <b style="color:var(--cyan)">@${esc(botName)}</b>`:" del negocio"}.</li>
          <li>Dale a <b style="color:var(--t1)">Iniciar</b> (o escribe /start).</li>
          <li>Genera tu código aquí abajo y envíaselo al bot.</li>
          <li>Vuelve y presiona <b style="color:var(--t1)">Ya lo envié</b>.</li>
        </ol>
        ${codeTG ? `
          <div class="flex gap-2 items-center mb-2 flex-wrap">
            <code class="mono px-3 py-2 rounded-lg flex-1 min-w-[180px] break-all" style="background:var(--bg);color:var(--cyan);border:1px solid var(--line-2)">${esc(codeTG)}</code>
            <button onclick="copiarCodigoTG()" class="btn-g px-3 py-2 rounded-lg">Copiar</button>
          </div>
          <button onclick="vincularTG()" class="btn-p px-4 py-2">Ya lo envié · Vincular</button>`
        : `<button onclick="crearCodigoTG()" class="btn-p px-4 py-2">Generar mi código</button>`}`}

      ${yo?.admin ? `
        <div class="mt-4 pt-3.5 border-t space-y-2.5" style="border-color:var(--line)">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="chip ${robotVivo()?'chip-ok':'chip-wn'}"><span class="dot"></span>Robot ${robotVivo()?'en línea':'sin señal'}</span>
            <span class="t-xs">${textoRobot()}</span>
          </div>
          ${!robotVivo() && minutosDesdeRevision()!==null
            ? aviso('var(--warn)','GitHub está saltando corridas (da baja prioridad a los repos gratuitos). Conecta el disparador externo de cron-job.org para que los avisos salgan puntuales.')
            : ""}
          <details>
            <summary class="t-xs cursor-pointer">Token del bot · ${tgToken?'conectado':'falta'}</summary>
            <div class="flex gap-2 mt-2.5 flex-wrap">
              <input id="tgTok" type="password" placeholder="1234567890:AAxx…" class="inp flex-1 min-w-[180px] px-3 py-2 rounded-xl text-xs">
              <button onclick="guardarTokenTG()" class="btn-g px-3 py-2">Guardar</button>
            </div>
            <p class="t-xs mt-2">Te lo da @BotFather al crear el bot. Se pone una sola vez y sirve para todo el equipo.</p>
          </details>
        </div>`:""}
    </div>`;

  c.innerHTML = `
    <div class="flex items-center gap-2 flex-wrap">
      <span class="chip ${chatTG?'chip-ok':'chip-wn'}"><span class="dot"></span>${chatTG?'Telegram activo':'Telegram sin vincular'}</span>
      ${chatTG && !enHorario() ? `<span class="chip chip-wn">En pausa hasta las ${ncfg.hIni}:00</span>`:""}
    </div>
    ${chatTG ? `<p class="t-sm mt-3" style="line-height:1.5">Te avisamos cada ${ncfg.minTareas} min lo que tengas pendiente${ncfg.soloHorario?`, de ${ncfg.hIni}:00 a ${ncfg.hFin}:00`:''}.</p>` : ""}
    ${chatTG ? `<details class="plegable mt-3"><summary><span class="flex-1">Ajustes de avisos</span><span class="fase-chev">${ico("flecha",14,1.8)}</span></summary><div class="px-3 pb-3">` : ""}
    ${pushBox}

    <div class="space-y-2.5 mt-3">
      <div class="deep rounded-2xl p-3.5">
        <p class="t-sm" style="color:var(--t1)">Repetir tareas pendientes</p>
        <div class="flex items-center gap-2 mt-2">
          <span class="t-xs">cada</span>
          <input type="number" min="1" value="${ncfg.minTareas}" onchange="setCfg('minTareas',this.value)" class="inp w-16 px-2.5 py-1.5 rounded-lg text-xs num">
          <span class="t-xs">minutos</span>
        </div>
      </div>

      <div class="deep rounded-2xl p-3.5">
        <label class="sw">
          <input type="checkbox" ${ncfg.clientesOn?'checked':''} onchange="setCfg('clientesOn',this.checked)">
          <span class="t-sm" style="color:var(--t1)">Recordar contestar clientes</span>
        </label>
        <div class="flex items-center gap-2 mt-2">
          <span class="t-xs">cada</span>
          <input type="number" min="1" value="${ncfg.minClientes}" onchange="setCfg('minClientes',this.value)" ${ncfg.clientesOn?'':'disabled'} class="inp w-16 px-2.5 py-1.5 rounded-lg text-xs num">
          <span class="t-xs">minutos</span>
        </div>
      </div>

      <div class="deep rounded-2xl p-3.5">
        <label class="sw">
          <input type="checkbox" ${ncfg.soloHorario?'checked':''} onchange="setCfg('soloHorario',this.checked)">
          <span class="t-sm" style="color:var(--t1)">Solo en horario de trabajo</span>
        </label>
        <div class="flex items-center gap-2 mt-2">
          <span class="t-xs">de</span>
          <input type="number" min="0" max="23" value="${ncfg.hIni}" onchange="setCfg('hIni',this.value)" ${ncfg.soloHorario?'':'disabled'} class="inp w-14 px-2.5 py-1.5 rounded-lg text-xs num">
          <span class="t-xs">a</span>
          <input type="number" min="1" max="24" value="${ncfg.hFin}" onchange="setCfg('hFin',this.value)" ${ncfg.soloHorario?'':'disabled'} class="inp w-14 px-2.5 py-1.5 rounded-lg text-xs num">
          <span class="t-xs">horas</span>
        </div>
      </div>

      <details>
        <summary class="t-xs cursor-pointer px-3.5 py-2.5 rounded-2xl deep">Avisos dentro del navegador — ${ncfg.on?'encendidos':'apagados'}</summary>
        <div class="mt-2 deep rounded-2xl p-3.5">
          <p class="t-sm mb-2.5" style="line-height:1.55">Esto es aparte de Telegram: solo salen mientras tengas esta página abierta. Con Telegram basta.</p>
          <div class="flex gap-2 flex-wrap">
            ${ncfg.on ? `<button onclick="probarNoti()" class="btn-g px-3 py-2">Probar</button>
                         <button onclick="apagarNotis()" class="btn-g px-3 py-2">Apagar</button>`
                      : `<button onclick="activarNotis()" class="btn-g px-3 py-2">Encender de todos modos</button>`}
          </div>
          ${nota?`<p class="t-xs mt-2.5" style="line-height:1.55">${nota}</p>`:""}
        </div>
      </details>
    </div>
    ${chatTG ? `</div></details>` : ""}`;
}

// El número de pendientes también se ve en el título de la pestaña
function actualizarTitulo(){
  const n = yo ? contarMias() : 0;
  document.title = (n ? `(${n}) ` : "") + "Centro de Control · Importaciones Yesica";
}
setInterval(()=>{ if(yo){ actualizarTitulo(); pintarCfgNotis(); } }, 60000);
reiniciarTimers();
setTimeout(()=>{ if(puedeAvisar()) avisoTareas(); }, 10000);

setTipo("Encargo");

// Íconos del riel y la barra superior
(function(){
  const map = { icAvisos:'campana', icNuevaH:'nueva', icAlertaH:'alerta', icFinH:'finanzas', icDirH:'direccion', icArchH:'archivo', icEqH1:'equipo', icEqH2:'equipo', icFlota:'flota', icHoy:'hoy', icCli:'usuario', icLleg:'avion', icMas:'mas3', icTareas:'tareas', icNueva:'nueva', icFin:'finanzas',
                icArch:'archivo', icEquipo:'equipo', icFotoIn:'foto' };
  Object.keys(map).forEach(id=>{ const e=document.getElementById(id); if(e) e.innerHTML = ico(map[id], 19, 1.6); });
  const k = { kiUnidades:'flota', kiAvance:'direccion', kiCobrar:'reloj', kiMias:'tareas' };
  Object.keys(k).forEach(id=>{ const e=document.getElementById(id); if(e) e.innerHTML = ico(k[id],16); });
  const be=document.getElementById('icEnc'); if(be) be.innerHTML = ico('apreton',16);
  const bs=document.getElementById('icStk'); if(bs) bs.innerHTML = ico('caja',16);
  const f = document.getElementById('icFecha'); if(f) f.innerHTML = ico('reloj', 14, 1.7);
  const s = document.getElementById('icSalir'); if(s) s.innerHTML = ico('salir', 15, 1.7);
})();
// Tema: auto → claro → oscuro
function pintarBtnTema(){
  const b=document.getElementById('btnTema'); if(!b) return;
  const p=window.__tema?.get()||'auto';
  b.innerHTML = ico(p==='light'?'sol':p==='dark'?'luna':'auto', 15, 1.7);
  b.title = p==='light'?'Tema: claro':p==='dark'?'Tema: oscuro':'Tema: automático (según tu teléfono)';
}
window.cambiarTema = function(){
  const orden=['dark','light','auto']; const p=window.__tema.get();
  const sig=orden[(orden.indexOf(p)+1)%3]; window.__tema.set(sig); pintarBtnTema();
  toast(sig==='auto'?'Tema automático, según tu teléfono':sig==='light'?'Modo claro':'Modo oscuro');
};
pintarBtnTema();
document.getElementById('fechaHoy').innerText =
  new Date().toLocaleDateString('es-SV',{ weekday:'short', day:'numeric', month:'short' });

// Menú de arriba: se vuelve vidrio al bajar (con margen, para no reaccionar a cada píxel ni al rebote del iPhone)
(function(){
  const tb = document.querySelector('.topbar'); if(!tb) return;
  let on = false;
  const revisar = () => { const y = window.scrollY;
    if(!on && y > 24){ on = true; tb.classList.add('scrolled'); }
    else if(on && y < 8){ on = false; tb.classList.remove('scrolled'); } };
  window.addEventListener('scroll', revisar, { passive:true }); revisar();
})();

// Pastilla rosa que se desliza al filtro activo (como el selector de /inventario)

/* ════════ EDITOR DE TAREAS DEL PROCESO (solo admin) ════════
   Trabaja sobre un borrador; nada cambia para el equipo hasta tocar "Guardar cambios".
   Se guarda en Firestore config/proceso y todos lo reciben al instante. */
window.verEquipo = function(v){
  document.getElementById('eqProc').classList.toggle('on', v==='proceso');
  document.getElementById('eqPers').classList.toggle('on', v==='personas');
  document.getElementById('procEd').classList.toggle('hidden', v!=='proceso');
  document.getElementById('eqPersonas').classList.toggle('hidden', v!=='personas');
  requestAnimationFrame(moverPastilla);
  if(v==='proceso') pintarProceso();
};
const procActual = () => ({
  fases:{ Encargo: FASES_ENC.map(f=>f.replace(/^\d+\s*·\s*/,'')), Stock: FASES_STK.map(f=>f.replace(/^\d+\s*·\s*/,'')) },
  tareas:{ Encargo: (procRaw?.Encargo || T_ENC).map(t=>({...t})), Stock: (procRaw?.Stock || T_STK).map(t=>({...t})) }
});
function borr(){ if(!procBorr) procBorr = JSON.parse(JSON.stringify(procActual())); return procBorr; }
function sucio(){ procSucio = true; pintarProceso(); }
const nuevoK = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2,5);
// Carros activos que ya marcaron esta tarea (para avisar antes de borrarla)
const usoTarea = k => autos.filter(a=>!a.archivado && a.tareas?.[k] && (a.tareas[k].ok || Object.keys(a.tareas[k].marcas||{}).length)).length;

function pintarProceso(){
  const box = document.getElementById('procEd'); if(!box) return;
  if(!yo?.admin){ box.innerHTML = `<div class="vacio"><p class="t-md">Solo un administrador puede editar las tareas.</p></div>`; return; }
  const B = borr(), tipo = procTipo, fases = B.fases[tipo], ts = B.tareas[tipo];
  const quien = procesoInfo?.por ? nombreU(procesoInfo.por) : null;
  const cuando = procesoInfo?.actualizado ? fch(Date.parse(procesoInfo.actualizado)) : '';
  const nombreT = k => (ts.find(t=>t.k===k)||{}).t || k;
  const fila = (t, i, lista) => {
    const abierta = procAbierta===t.k;
    const per = (t.personas||[]);
    const marcas = [t.foto&&'Comprobante', t.pago&&'Pago', esGasto(t)&&'Gasto', t.multi&&'Cada quien marca', t.opc&&'Opcional', t.repetible&&`Cada ${cadaDias(t)===1?'día':cadaDias(t)+' días'}`, t.hito&&'Punto de control', t.rep&&'Solo si se repara'].filter(Boolean);
    return `<div class="pe-t${abierta?' abierta':''}" id="pe-${t.k}">
      <div class="pe-fila" onclick="peAbrir('${t.k}')">
        <span class="pe-n num">${i+1}</span>
        <div class="min-w-0 flex-1">
          <p class="pe-tt">${esc(t.t)||'<em>Sin nombre</em>'}</p>
          <p class="pe-meta">${esc(areaN(t.a))}${per.length?` · <b>${esc(per.map(nombreU).join(', '))}</b>`:' · todos los del área'}${marcas.length?` · ${marcas.join(' · ')}`:''}</p>
        </div>
        <div class="pe-ord" onclick="event.stopPropagation()">
          <button class="pe-ib" title="Subir" ${i===0&&t.f===0?'disabled':''} onclick="peMover('${t.k}',-1)">${ico('subir',16,2)}</button>
          <button class="pe-ib" title="Bajar" ${i===lista.length-1&&t.f===fases.length-1?'disabled':''} onclick="peMover('${t.k}',1)">${ico('bajar',16,2)}</button>
        </div>
      </div>
      ${abierta ? `<div class="pe-form" onclick="event.stopPropagation()">
        <label class="campo"><span class="lbl">Tarea</span><input class="inp" value="${esc(t.t)}" oninput="peCampo('${t.k}','t',this.value,true)"></label>
        <label class="campo"><span class="lbl">Detalle <em class="t-xs" style="font-style:normal">(opcional)</em></span><input class="inp" value="${esc(t.d||'')}" placeholder="Cómo se hace, qué adjuntar…" oninput="peCampo('${t.k}','d',this.value,true)"></label>
        <div class="rejilla">
          <label class="campo"><span class="lbl">Área</span><select class="inp" onchange="peCampo('${t.k}','a',this.value)">${AREAS.map(a=>`<option value="${a.k}" ${a.k===t.a?'selected':''}>${esc(a.n)}</option>`).join('')}</select></label>
          <label class="campo"><span class="lbl">Etapa</span><select class="inp" onchange="peEtapa('${t.k}',+this.value)">${fases.map((f,fi)=>`<option value="${fi}" ${fi===t.f?'selected':''}>${fi+1}. ${esc(f)}</option>`).join('')}</select></label>
        </div>
        <div class="campo"><span class="lbl">¿Quién la hace?</span>
          <div class="pe-chips">${Object.keys(EQUIPO).map(u=>`<button type="button" class="pe-chip${per.includes(u)?' on':''}" onclick="pePersona('${t.k}','${u}')">${esc(nombreU(u))}</button>`).join('')}</div>
          <p class="t-xs mt-1.5">${per.length?'Solo a ellos les aparece y les llega el aviso.':'Sin nadie marcado: le toca a todos los que tengan el área '+esc(areaN(t.a))+'.'}</p>
        </div>
        <div class="pe-sw">
          ${[['foto','Pide comprobante (foto)'],['pago','Es un pago del cliente'],['gasto','Es un gasto del carro (pide monto)'],['multi','Cada quien marca su parte'],['opc','Opcional'],['repetible','Constante (se repite)'],['hito','Punto de control (lo que sigue la espera)'],...(procTipo==='Stock'?[['rep','Solo si el carro se repara']]:[])].map(([c,n])=>
            `<label class="pe-sw-i"><input type="checkbox" ${(c==='gasto'?esGasto(t):t[c])?'checked':''} onchange="peCampo('${t.k}','${c}',this.checked)"><span class="pe-sw-b"></span>${n}</label>`).join('')}
        </div>
        <div class="rejilla">
          <label class="campo"><span class="lbl">Va con</span><select class="inp" onchange="peCampo('${t.k}','c',this.value)"><option value="log" ${carril(t)==='log'?'selected':''}>Logística (subasta, naviera, aduana)</option><option value="venta" ${carril(t)==='venta'?'selected':''}>Venta y cobros</option></select></label>
          <label class="campo"><span class="lbl">${t.repetible?'Se repite cada (días)':'Avisar atraso a los (días)'}</span><input class="inp" type="number" min="1" max="90" value="${t.repetible?cadaDias(t):plazoDe(t)}" onchange="peCampo('${t.k}','${t.repetible?'cada':'plazo'}',Math.max(1,+this.value||7))"></label>
        </div>
        ${t.repetible?`<label class="campo"><span class="lbl">Se repite hasta que se haga</span><select class="inp" onchange="peCampo('${t.k}','hasta',this.value)">
          <option value="">El final del proceso</option>${ts.filter(x=>x.k!==t.k && !x.archivada).map(x=>`<option value="${x.k}" ${x.k===t.hasta?'selected':''}>${esc(x.t)}</option>`).join('')}</select></label>`:''}
        <div class="pe-acc">
          <button class="pe-borrar" onclick="peBorrar('${t.k}')">${ico('archivo',14,1.8)} Archivar tarea</button>
          <button class="btn-g px-4 py-2" onclick="peAbrir('${t.k}')">Listo</button>
        </div>
      </div>` : ''}
    </div>`;
  };
  box.innerHTML = `
    <div class="pe-cab">
      <div class="seg seg-f pe-seg"><span class="seg-pill" aria-hidden="true"></span>
        <button class="tab ${tipo==='Encargo'?'on':''}" onclick="peTipo('Encargo')">Encargo <i>${B.tareas.Encargo.filter(t=>!t.archivada).length}</i></button>
        <button class="tab ${tipo==='Stock'?'on':''}" onclick="peTipo('Stock')">Stock <i>${B.tareas.Stock.filter(t=>!t.archivada).length}</i></button>
      </div>
      <p class="t-xs">${quien?`Último cambio: ${esc(quien)}${cuando?' · '+cuando:''}`:'Vienen del tablero. Desde aquí ya las puedes cambiar.'}</p>
    </div>
    ${fases.map((f,fi)=>{ const lista = ts.filter(t=>t.f===fi && !t.archivada); return `
      <div class="pe-fase">
        <div class="pe-fh">
          <span class="pe-fn num">${fi+1}</span>
          <input class="pe-fi" value="${esc(f)}" aria-label="Nombre de la etapa" oninput="peFaseNombre(${fi},this.value)">
          <span class="t-xs flex-shrink-0">${lista.length} tarea${lista.length===1?'':'s'}</span>
          ${!lista.length && fases.length>1 ? `<button class="pe-ib" title="Quitar etapa" onclick="peFaseBorrar(${fi})">${ico('basura',14,1.8)}</button>`:''}
        </div>
        <div class="pe-lista">${lista.map((t,i)=>fila(t,i,lista)).join('') || `<p class="pe-vacia">Sin tareas en esta etapa.</p>`}</div>
        <button class="pe-add" onclick="peNueva(${fi})">${ico('mas',14,2)} Agregar tarea</button>
      </div>`; }).join('')}
    <button class="pe-add-f" onclick="peFaseNueva()">${ico('mas',15,2)} Agregar etapa</button>
    ${ts.some(t=>t.archivada) ? `<details class="pe-arch"><summary>Tareas archivadas · ${ts.filter(t=>t.archivada).length}</summary>
      ${ts.filter(t=>t.archivada).map(t=>`<div class="pe-arch-f"><span class="flex-1 min-w-0 truncate">${esc(t.t)}</span><button class="btn-g px-3 py-1.5" onclick="peRestaurar('${t.k}')">Restaurar</button></div>`).join('')}</details>` : ''}
    <div class="pe-barra${procSucio?' on':''}">
      <span>${procSucio?'Tienes cambios sin guardar':'Todo guardado'}</span>
      <div class="flex gap-2">
        ${procSucio?`<button class="btn-g px-4 py-2.5" onclick="peDescartar()">Descartar</button>`:''}
        <button class="btn-p px-5 py-2.5" ${procSucio?'':'disabled'} onclick="peGuardar()">Guardar cambios</button>
      </div>
    </div>`;
  requestAnimationFrame(moverPastilla);
}
// Reordena dentro de la etapa; en la orilla pasa a la etapa de al lado
window.peMover = function(k, dir){
  const ts = borr().tareas[procTipo], nf = borr().fases[procTipo].length;
  const t = ts.find(x=>x.k===k); if(!t) return;
  const lista = ts.filter(x=>x.f===t.f && !x.archivada), i = lista.indexOf(t);
  if((dir<0 && i===0) || (dir>0 && i===lista.length-1)){
    const nfa = t.f + dir; if(nfa<0 || nfa>=nf) return;
    ts.splice(ts.indexOf(t),1); t.f = nfa;
    const dest = ts.filter(x=>x.f===nfa && !x.archivada);
    if(dir<0){ const ult = dest[dest.length-1]; ts.splice(ult ? ts.indexOf(ult)+1 : ts.length, 0, t); }
    else { const pri = dest[0]; ts.splice(pri ? ts.indexOf(pri) : ts.length, 0, t); }
  } else {
    const otro = lista[i+dir], a = ts.indexOf(t), b = ts.indexOf(otro);
    [ts[a], ts[b]] = [ts[b], ts[a]];
  }
  ordenar(); sucio();
  requestAnimationFrame(()=> document.getElementById('pe-'+k)?.scrollIntoView({block:'nearest', behavior:'smooth'}));
};
function ordenar(){ const ts = borr().tareas[procTipo]; const pos = new Map(ts.map((t,i)=>[t,i])); ts.sort((a,b)=> (a.f-b.f) || (pos.get(a)-pos.get(b))); }
window.peAbrir = k => { procAbierta = procAbierta===k ? null : k; pintarProceso(); };
window.peTipo = t => { procTipo = t; procAbierta = null; pintarProceso(); };
window.peCampo = function(k, c, val, enVivo){
  const t = borr().tareas[procTipo].find(x=>x.k===k); if(!t) return;
  if(c==='gasto') t.gasto = !!val;
  else if(typeof val==='boolean'){ if(val) t[c]=true; else delete t[c]; }
  else if(c==='hasta' && !val) delete t.hasta;
  else t[c] = val;
  if(c==='d' && !val) delete t.d;
  if(c==='repetible' && !val) delete t.hasta;
  procSucio = true;
  if(enVivo){   // mientras escribe no se repinta (para no perder el cursor): solo el título y la barra
    const tt = document.querySelector(`#pe-${k} .pe-tt`); if(tt && c==='t') tt.textContent = val || 'Sin nombre';
    barraSucia(); return;
  }
  pintarProceso();
};
function barraSucia(){
  const b = document.querySelector('.pe-barra'); if(!b || b.classList.contains('on')) return;
  b.classList.add('on'); b.querySelector('span').textContent = 'Tienes cambios sin guardar';
  const g = b.querySelector('.btn-p'); if(g) g.disabled = false;
  const d = document.createElement('button'); d.className='btn-g px-4 py-2.5'; d.textContent='Descartar'; d.onclick=()=>peDescartar();
  g?.parentNode.insertBefore(d, g);
}
window.peEtapa = function(k, f){ const ts = borr().tareas[procTipo]; const t = ts.find(x=>x.k===k); if(!t) return; ts.splice(ts.indexOf(t),1); t.f = f; ts.push(t); ordenar(); sucio(); };
window.pePersona = function(k, u){
  const t = borr().tareas[procTipo].find(x=>x.k===k); if(!t) return;
  const p = new Set(t.personas||[]); p.has(u) ? p.delete(u) : p.add(u);
  if(p.size) t.personas = [...p]; else delete t.personas;
  sucio();
};
window.peNueva = function(fi){
  const ts = borr().tareas[procTipo], k = nuevoK();
  const dest = ts.filter(x=>x.f===fi), ult = dest[dest.length-1];
  ts.splice(ult ? ts.indexOf(ult)+1 : ts.length, 0, { k, f:fi, a:'direccion', t:'Nueva tarea' });
  procAbierta = k; sucio();
  requestAnimationFrame(()=>{ const i = document.querySelector(`#pe-${k} .pe-form input`); i?.focus(); i?.select(); i?.scrollIntoView({block:'center', behavior:'smooth'}); });
};
window.peBorrar = async function(k){
  const ts = borr().tareas[procTipo], t = ts.find(x=>x.k===k); if(!t) return;
  if(FIJAS.includes(k)){ toast('Esta tarea mueve el estado del carro (en camino, en el país, entregado). No se puede quitar, pero sí cambiarle el nombre.','warn'); return; }
  const n = usoTarea(k);
  const r = await dialogo({ titulo:'¿Archivar esta tarea?', texto:`<b>${esc(t.t)}</b><br>Deja de salir en el proceso y en los avisos.${n?` Los ${n} carro${n>1?'s':''} que ya la marcaron conservan su avance.`:''} La puedes restaurar cuando quieras.`, ok:'Archivar tarea' });
  if(!r) return;
  t.archivada = true;
  ts.forEach(x=>{ if(x.hasta===k) delete x.hasta; });
  procAbierta = null; sucio();
};
window.peRestaurar = function(k){ const t = borr().tareas[procTipo].find(x=>x.k===k); if(!t) return; delete t.archivada; sucio(); };
window.peFaseNombre = (fi, v) => { borr().fases[procTipo][fi] = v; procSucio = true; barraSucia(); };
window.peFaseNueva = () => { borr().fases[procTipo].push('Nueva etapa'); sucio(); };
window.peFaseBorrar = function(fi){
  const B = borr(); if(B.tareas[procTipo].some(t=>t.f===fi && !t.archivada)) return;
  B.fases[procTipo].splice(fi,1); B.tareas[procTipo].forEach(t=>{ if(t.f>fi) t.f--; else if(t.f===fi) t.f = Math.max(0, fi-1); }); sucio();
};
window.peDescartar = () => { if(!confirm('¿Descartar los cambios que no guardaste?')) return; procBorr = null; procSucio = false; procAbierta = null; pintarProceso(); };
window.peGuardar = async function(){
  const B = borr();
  for(const tipo of ['Encargo','Stock']){
    if(!B.tareas[tipo].filter(t=>!t.archivada).length){ toast(`${tipo} se quedaría sin tareas.`,'warn'); return; }
    if(B.fases[tipo].some(f=>!String(f).trim())){ toast('Hay una etapa sin nombre.','warn'); return; }
    const vacia = B.tareas[tipo].find(t=>!String(t.t).trim()); if(vacia){ procTipo = tipo; procAbierta = vacia.k; pintarProceso(); toast('Hay una tarea sin nombre.','warn'); return; }
  }
  const limpio = JSON.parse(JSON.stringify(B));
  ['Encargo','Stock'].forEach(tp => limpio.tareas[tp] = limpio.tareas[tp].map(t=>{ const o={}; Object.keys(t).forEach(c=>{ if(t[c]!==undefined && t[c]!=='' && (t[c]!==false || c==='gasto')) o[c]=t[c]; }); o.t=String(o.t).trim(); return o; }));
  const btn = document.querySelector('.pe-barra .btn-p'); if(btn){ btn.disabled = true; btn.textContent = 'Guardando…'; }
  try{
    await setDoc(doc(db,"config","proceso"), { ...limpio, version:PROC_V, fuente:'control', actualizado:new Date().toISOString(), por:yo.usuario });
    registrar('proceso', null, 'Guardó cambios en las tareas del proceso');
    procSucio = false; procBorr = null; procAbierta = null;
    toast('Tareas guardadas. Ya le aparecen así a todo el equipo.');
    pintarProceso();
  }catch(e){
    toast('No se pudo guardar: '+(e.code||e.message), 'err');
    if(btn){ btn.disabled = false; btn.textContent = 'Guardar cambios'; }
  }
};
window.addEventListener('beforeunload', e=>{ if(procSucio){ e.preventDefault(); e.returnValue=''; } });

function moverPastilla(){
  document.querySelectorAll('.seg-f').forEach(cont=>{
    const on = cont.querySelector('.tab.on'), p = cont.querySelector('.seg-pill'); if(!p || !on || !on.offsetWidth) return;
    p.style.width = on.offsetWidth + 'px'; p.style.transform = `translateX(${on.offsetLeft}px)`;
  });
}
window.addEventListener('resize', moverPastilla);
setTimeout(moverPastilla, 60);

// Brillo del borde que sigue al mouse en las tarjetas (solo compu)
if(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches){
  document.addEventListener('pointermove', e=>{
    const c = e.target.closest && e.target.closest('.vcard, .hero-sig'); if(!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX-r.left)+'px'); c.style.setProperty('--my', (e.clientY-r.top)+'px');
  }, { passive:true });
  const g = document.createElement('div'); g.className = 'cursor-glow'; document.body.appendChild(g);
  let gx=0, gy=0, tx=0, ty=0, vivo=false;
  document.addEventListener('pointermove', e=>{ tx=e.clientX; ty=e.clientY; g.style.opacity='1'; if(!vivo){ vivo=true; requestAnimationFrame(seguir); } }, { passive:true });
  document.addEventListener('pointerleave', ()=> g.style.opacity='0');
  function seguir(){ gx+=(tx-gx)*.12; gy+=(ty-gy)*.12; g.style.transform=`translate(${gx}px,${gy}px)`;
    if(Math.abs(tx-gx)+Math.abs(ty-gy) > .5) requestAnimationFrame(seguir); else vivo=false; }
}

// Pantalla de carga: se va en cuanto el sistema está listo (nunca más de ~1.5 s)
(function(){
  const l = document.getElementById('cargador'); if(!l) return;
  const quitar = () => { l.classList.add('fuera'); setTimeout(()=>l.remove(), 700); };
  const t0 = performance.now();
  const listo = () => setTimeout(quitar, Math.max(0, 700 - (performance.now()-t0)));
  const obs = new MutationObserver(()=>{
    if(!document.getElementById('app').classList.contains('hidden') || !document.getElementById('login').classList.contains('hidden')){ obs.disconnect(); listo(); }
  });
  obs.observe(document.body, { subtree:true, attributes:true, attributeFilter:['class'] });
  setTimeout(quitar, 1600);
})();
