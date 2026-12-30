/* ══════════════════════════════════════════════════════════════
   CHOK'BETON — Constats de chantier
   1. Réglages et outils   2. Métier (désignations, métrés)
   3. Stockage             4. Écrans
   5. Actions              6. Signature et croquis
   7. PDF                  8. Envoi
   ══════════════════════════════════════════════════════════════ */
'use strict';

// ═══ 1. RÉGLAGES ET OUTILS ══════════════════════════════════════
const VERSION = 'v11 bêta';
// BÊTA : pas de code, et rien ne part au client. Mettre false ici ET dans apps-script.gs au lancement.
const BETA = true;
const SERVEUR = 'https://script.google.com/macros/s/AKfycbxZZpTk0huPOlvI6sbHC6dkBmXEVMUugNGZkzwGVI4GsrRrkIdMW8SpbBJDGKJNukiH-A/exec';
const GEOCODE = 'https://data.geopf.fr/geocodage';
const PHOTO_MAX = 1400, PHOTO_Q = 0.7, NB_PHOTOS = 10, NB_HISTORIQUE = 30, NB_NUMEROS = 3;

const EQUIPE = [
  { id: 'christopher', nom: 'Christopher', email: 'christopher@chok-beton.fr' },
  { id: 'christian', nom: 'Christian', email: 'christian@chok-beton.fr' },
  { id: 'ghislain', nom: 'Ghislain', email: 'ghislain@chok-beton.fr' }
];
const NIVEAUX = ['SS3', 'SS2', 'SS1', 'RDJ', 'RDC', 'Entresol', 'R+1', 'R+2', 'R+3', 'R+4', 'R+5', 'R+6', 'R+7', 'R+8', 'R+9', 'R+10', 'Toiture'];
const DIAMS = [40, 50, 60, 70, 80, 100, 110, 120, 130, 150, 160, 200, 220, 250, 300, 320, 350, 400];
const EPAISSEURS = [10, 12, 15, 16, 18, 20, 22, 25, 30, 40];
const LAMELLES = ['S512', 'S812', 'S1012', 'S1512', 'WRAP'];
const SUPPORTS = { plancher: 'Plancher', voile: 'Voile', poutre: 'Poutre' };
const PROTS = { etai: 'Étai', cp: 'Fermeture CP', polyane: 'Polyane', aspi: 'Aspiration', evac: 'Évacuation' };

const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
const copie = o => JSON.parse(JSON.stringify(o));

/* Gabarit HTML : toute valeur est échappée, sauf celles issues de h`` ou brut().
   Un guillemet ou un < tapé par le chef ne peut donc jamais casser l'écran. */
const brut = s => ({ __h: String(s) });
const ech = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rendu = v => v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(rendu).join('') : v.__h != null ? v.__h : ech(v);
const h = (s, ...v) => brut(s.reduce((a, x, i) => a + x + (i < v.length ? rendu(v[i]) : ''), ''));

const nombre = v => { const x = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(x) && x > 0 ? x : 0; };
const arr = (x, d = 2) => Math.round((x + 1e-9) * 10 ** d) / 10 ** d;
const fr = x => String(x).replace('.', ',');
const deux = n => ('0' + n).slice(-2);
const jourISO = (d = new Date()) => d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate());
const dateFr = s => { const p = String(s || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
const heureFr = t => { const d = new Date(t); return deux(d.getHours()) + 'h' + deux(d.getMinutes()); };
const periode = r => r.debut && r.fin && r.debut !== r.fin ? 'du ' + dateFr(r.debut) + ' au ' + dateFr(r.fin) : dateFr(r.debut || r.fin || r.date);
const numComplet = r => (r.num || '—') + (nombre(r.visite) > 1 ? ' / V' + parseInt(r.visite, 10) : '');
const aCode = () => !!(E.compte && E.compte.code), essai = () => BETA && !aCode(), peutEnvoyer = () => BETA || aCode();
const emailOk = e => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>".]{2,}$/.test(e || '');

// ═══ 2. MÉTIER ══════════════════════════════════════════════════
/* Un travail = une ligne du constat papier.
   Unités de saisie : Ø mm · épaisseur cm · longueurs m · ouvertures cm */
const TYPES = {
  car: { nom: 'Carottage', ico: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>' },
  sci: { nom: 'Sciage', ico: '<circle cx="12" cy="9" r="6"/><path d="M2 20h20M12 15v5"/>' },
  ouvcar: { nom: 'Ouverture', ico: '<rect x="4" y="4" width="16" height="16" stroke-dasharray="4 3"/><path d="M9 12h6M12 9v6"/>' },
  cb: { nom: 'Lamelles', ico: '<path d="M4 6h16M4 12h16M4 18h16"/>' },
  att: { nom: 'Attente', ico: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>' },
  note: { nom: 'Autre / note', ico: '<path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/>' }
};
TYPES.ouvsci = { nom: 'Ouverture', ico: TYPES.ouvcar.ico };
const icone = t => brut('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' + TYPES[t].ico + '</svg>');

const neuf = {
  car: () => ({ diam: '', nb: 1, ep: '', supp: '', haut: '', prots: {} }),
  sci: () => ({ nb: 1, long: '', ep: '', supp: '', haut: '', prots: {} }),
  ouvcar: () => ({ nb: 1, larg: '', long: '', ep: '', supp: '', haut: '', prots: {}, sous: [{ diam: 200, nb: '', ep: '' }] }),
  ouvsci: () => ({ nb: 1, larg: '', long: '', ep: '', supp: '', haut: '', prots: {}, ouvtype: '', blocs: '', coupes: [{ nb: 1, long: '', ep: '' }], sous: [] }),
  cb: () => ({ cbtype: '', nb: 1, long: '', ori: 'horizontal', prots: {} }),
  att: () => ({ heures: '', texte: '' }),
  note: () => ({ genre: 'autre', texte: '' })
};

const suppTxt = t => t.supp ? ' — ' + SUPPORTS[t.supp].toLowerCase() + (t.supp !== 'plancher' && nombre(t.haut) ? ' à ' + fr(nombre(t.haut)) + ' m' : '') : '';
const protTxt = t => Object.keys(PROTS).filter(k => t.prots && t.prots[k]).map(k => PROTS[k]).join(', ');
const s_ = n => n > 1 ? 's' : '';

/* Transforme un travail en lignes chiffrables, rédigées comme dans les devis :
   carottage en cml (nombre × épaisseur en cm), sciage en m² (longueur × épaisseur). */
function lignes(t) {
  const nb = Math.max(1, parseInt(t.nb, 10) || 1), base = { niveau: t.niveau || '', zone: t.zone || '', supp: t.supp ? SUPPORTS[t.supp] : '', haut: nombre(t.haut) || '', prot: protTxt(t), sous: false };
  const car = (c, n, ep, extra) => ({ ...base, prot: '', ...extra, des: n + ' Ø' + (nombre(c.diam) || '?') + ' mm ép. ' + fr(ep) + ' cm', unite: 'cml', qte: arr(n * ep), diam: nombre(c.diam), nb: n, ep: ep, long: '' });
  if (t.type === 'car') { const l = car(t, nb, nombre(t.ep), { prot: base.prot }); l.des += suppTxt(t); return [l]; }
  if (t.type === 'sci') return [{ ...base, des: (nb > 1 ? nb + ' traits de sciage de ' : 'Sciage de ') + fr(nombre(t.long)) + ' m ép. ' + fr(nombre(t.ep)) + ' cm' + suppTxt(t), unite: 'm²', qte: arr(nb * nombre(t.long) * nombre(t.ep) / 100, 3), diam: '', nb: nb, ep: nombre(t.ep), long: nombre(t.long) }];
  if (t.type === 'cb') return [{ ...base, des: nb + ' lamelle' + s_(nb) + ' carbone' + (t.cbtype ? ' ' + t.cbtype : '') + ' de ' + fr(nombre(t.long)) + ' m, pose ' + (t.ori === 'vertical' ? 'verticale' : 'horizontale'), unite: 'ml', qte: arr(nb * nombre(t.long)), diam: '', nb: nb, ep: '', long: nombre(t.long) }];
  if (t.type === 'att') return [{ ...base, des: 'Attente : ' + (t.texte || '').trim(), unite: 'h', qte: arr(nombre(t.heures)), diam: '', nb: '', ep: '', long: '' }];
  if (t.type === 'note') return [{ ...base, des: (t.genre === 'obs' ? 'Observation : ' : '') + (t.texte || '').trim(), unite: '', qte: '', diam: '', nb: '', ep: '', long: '', note: t.genre === 'obs' }];
  // Ouvertures : la dimension, puis ce qui a été percé ou scié pour la faire
  const out = [{ ...base, des: nb + ' ouverture' + s_(nb) + (t.type === 'ouvsci' ? ' par sciage ' : ' par carottage ') + fr(nombre(t.larg)) + ' × ' + fr(nombre(t.long)) + ' cm' + (nombre(t.ep) ? ' ép. ' + fr(nombre(t.ep)) + ' cm' : '') + suppTxt(t)
    + (t.ouvtype ? ' (' + t.ouvtype + ')' : '') + (nombre(t.blocs) ? ', ' + nombre(t.blocs) + ' bloc' + s_(nombre(t.blocs)) + ' évacué' + s_(nombre(t.blocs)) : ''),
    unite: 'U', qte: nb, diam: '', nb: nb, ep: nombre(t.ep) || '', long: '', surface: nb * nombre(t.larg) * nombre(t.long) / 10000 }];
  (t.coupes || []).filter(c => nombre(c.long)).forEach(c => {
    const n = Math.max(1, parseInt(c.nb, 10) || 1), ep = nombre(c.ep) || nombre(t.ep);
    out.push({ ...base, prot: '', sous: true, des: (n > 1 ? n + ' traits de sciage de ' : 'Sciage de ') + fr(nombre(c.long)) + ' m ép. ' + fr(ep) + ' cm', unite: 'm²', qte: arr(n * nombre(c.long) * ep / 100, 3), diam: '', nb: n, ep: ep, long: nombre(c.long) });
  });
  (t.sous || []).filter(c => nombre(c.diam)).forEach(c => out.push(car(c, Math.max(1, parseInt(c.nb, 10) || 1), nombre(c.ep) || nombre(t.ep), { sous: true })));
  return out;
}

function manqueTravail(t) {
  if (t.type === 'car') return !nombre(t.diam) ? 'Choisissez le diamètre' : !nombre(t.ep) ? 'Indiquez l’épaisseur' : !t.supp ? 'Plancher, voile ou poutre ?' : '';
  if (t.type === 'sci') return !nombre(t.long) ? 'Indiquez la longueur' : !nombre(t.ep) ? 'Indiquez l’épaisseur' : !t.supp ? 'Plancher, voile ou poutre ?' : '';
  if (t.type === 'cb') return !nombre(t.long) ? 'Indiquez la longueur d’une lamelle' : '';
  if (t.type === 'att') return !nombre(t.heures) ? 'Indiquez la durée' : !(t.texte || '').trim() ? 'Indiquez la raison' : '';
  if (t.type === 'note') return !(t.texte || '').trim() ? 'Écrivez votre note' : '';
  if (!nombre(t.larg) || !nombre(t.long)) return 'Indiquez les dimensions';
  if (!nombre(t.ep)) return 'Indiquez l’épaisseur';
  if (!t.supp) return 'Plancher, voile ou poutre ?';
  if (t.type === 'ouvsci' && !(t.coupes || []).length) return 'Ajoutez les traits de sciage';
  if (t.type === 'ouvsci' && t.coupes.some(c => !nombre(c.long))) return 'Indiquez la longueur des traits';
  if (t.type === 'ouvcar' && !(t.sous || []).length) return 'Ajoutez les carottages';
  if ((t.sous || []).some(c => !nombre(c.diam))) return 'Diamètre manquant';
  if ((t.sous || []).some(c => !nombre(c.nb))) return 'Combien de carottages ?';
  return '';
}
// Le chef a-t-il commencé à remplir ?
const entame = t => [t.diam, t.long, t.larg, t.heures, t.texte].some(v => String(v || '').trim());
// Valeur possible mais très inhabituelle : souvent une erreur d'unité (cm tapés en m, m tapés en cm)
function doute(t) {
  const d = [], v = (x, min, max, nom, u) => { const n = nombre(x); if (n && (n < min || n > max)) d.push(nom + ' : ' + fr(n) + ' ' + u); };
  const ouv = t.type === 'ouvcar' || t.type === 'ouvsci';
  v(t.nb, 1, 200, 'Nombre', ''); v(t.ep, 3, 150, 'Épaisseur', 'cm'); v(t.diam, 10, 1000, 'Diamètre', 'mm'); v(t.haut, 0, 15, 'Hauteur', 'm'); v(t.heures, 0, 12, 'Attente', 'h');
  if (ouv) { v(t.larg, 10, 1000, 'Largeur', 'cm'); v(t.long, 10, 1000, 'Longueur', 'cm'); } else v(t.long, 0, 30, 'Longueur', 'm');
  (t.coupes || []).forEach(c => { v(c.long, 0, 30, 'Longueur d’un trait', 'm'); v(c.ep, 3, 150, 'Épaisseur', 'cm'); v(c.nb, 1, 200, 'Nombre de traits', ''); });
  (t.sous || []).forEach(c => { v(c.diam, 10, 1000, 'Diamètre', 'mm'); v(c.ep, 3, 150, 'Épaisseur', 'cm'); v(c.nb, 1, 200, 'Nombre de carottages', ''); });
  return d.join('\n');
}

// Travaux dans l'ordre du bâtiment, puis par zone
function trier(travaux) {
  const rang = n => { const i = NIVEAUX.indexOf(n); return i < 0 ? 99 : i; };
  return travaux.map((t, i) => ({ t, i })).sort((a, b) => rang(a.t.niveau) - rang(b.t.niveau) || String(a.t.niveau).localeCompare(b.t.niveau) || String(a.t.zone || '').localeCompare(b.t.zone || '', 'fr', { numeric: true }) || a.i - b.i).map(x => x.t);
}
function toutesLignes(r) { return trier(r.travaux).flatMap(lignes); }

// Une seule source pour l'écran, le PDF, l'email et le registre
function metres(r) {
  const L = toutesLignes(r), som = (f, q) => L.filter(f).reduce((a, l) => a + q(l), 0);
  const estCar = l => l.unite === 'cml', estSci = l => l.unite === 'm²', diams = {};
  L.filter(estCar).forEach(l => { const d = diams[l.diam] = diams[l.diam] || { nb: 0, cml: 0 }; d.nb += l.nb; d.cml = arr(d.cml + l.qte); });
  return {
    niveaux: new Set(r.travaux.map(t => t.niveau)).size,
    nbCar: som(estCar, l => l.nb), mlCar: arr(som(estCar, l => l.qte) / 100), diams,
    mlSci: arr(som(estSci, l => l.nb * l.long)), m2Sci: arr(som(estSci, l => l.qte), 3),
    nbCb: som(l => l.unite === 'ml', l => l.nb), mlCb: arr(som(l => l.unite === 'ml', l => l.qte)),
    nbOuv: som(l => l.unite === 'U', l => l.nb), m2Ouv: arr(som(l => l.unite === 'U', l => l.surface)),
    heures: arr(som(l => l.unite === 'h', l => l.qte))
  };
}
function totaux(r) {
  const m = metres(r), out = Object.keys(m.diams).map(Number).sort((a, b) => a - b).map(d => ['Carottage Ø' + d + ' mm', m.diams[d].nb + ' u', fr(m.diams[d].cml) + ' cml']);
  if (m.mlSci) out.push(['Sciage', fr(m.mlSci) + ' ml', fr(m.m2Sci) + ' m²']);
  if (m.nbOuv) out.push(['Ouvertures', m.nbOuv + ' u', fr(m.m2Ouv) + ' m²']);
  if (m.nbCb) out.push(['Lamelles carbone', m.nbCb + ' u', fr(m.mlCb) + ' ml']);
  if (m.heures) out.push(['Attente', '', fr(m.heures) + ' h']);
  return out;
}

function manqueConstat(r, media) {
  const m = [];
  if (!(r.addr || '').trim()) m.push(['Adresse du chantier', 1]);
  if (!(r.client || '').trim()) m.push(['Nom du client', 1]);
  if (!(r.tech || '').trim()) m.push(['Chef d’équipe', 1]);
  if (!r.debut) m.push(['Date de début des travaux', 1]);
  if (!r.date) m.push(['Date du constat', 1]);
  if (r.debut && r.fin && r.fin < r.debut) m.push(['Les dates sont inversées', 1]);
  if (!r.travaux.length) m.push(['Aucun travail saisi', 2]);
  if (r.reserves.has && !r.reserves.texte.trim()) m.push(['Texte des réserves', 3]);
  if (!r.sig.absent && !media.sig) m.push(['Signature du client', 3]);
  if (!r.resp) m.push(['Responsable CHOK’BETON', 3]);
  if (r.envoi === 'email' && !r.sig.absent && !emailOk(r.email)) m.push([r.email ? 'Email du client incorrect' : 'Email du client', 3]);
  if (r.envoi !== 'email' && r.email && !emailOk(r.email)) m.push(['Email du client incorrect', 3]);
  return m;
}

// Ce que le client signe. Si ça change, la signature ne vaut plus.
const contenuSigne = r => JSON.stringify([r.num, r.visite, r.date, r.debut, r.fin, r.addr, r.client, r.tech, r.reserves.has ? r.reserves.texte : '', toutesLignes(r).map(l => [l.niveau, l.zone, l.des, l.prot, l.qte])]);

// ═══ 3. STOCKAGE (sur le téléphone, fonctionne sans réseau) ═════
let base = null; const secours = { kv: {}, constats: {}, medias: {} };
function ouvrirBase() {
  return new Promise(ok => {
    let rq; try { rq = indexedDB.open('chokbeton', 2); } catch (e) { return ok(null); }
    rq.onupgradeneeded = () => {
      const db = rq.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('constats')) db.createObjectStore('constats', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('medias')) db.createObjectStore('medias', { keyPath: 'id' });
    };
    rq.onsuccess = () => { rq.result.onversionchange = () => rq.result.close(); ok(rq.result); };
    rq.onerror = () => ok(null);
  });
}
function bd(store, mode, fn) {
  return new Promise((ok, ko) => {
    const tx = base.transaction(store, mode), rq = fn(tx.objectStore(store));
    tx.oncomplete = () => ok(rq && rq.result); tx.onerror = tx.onabort = () => ko(tx.error || new Error('Enregistrement impossible'));
  });
}
const lire = (s, id) => base ? bd(s, 'readonly', x => x.get(id)) : Promise.resolve(secours[s][id]);
const lireTout = s => base ? bd(s, 'readonly', x => x.getAll()) : Promise.resolve(Object.values(secours[s]));
const effacer = (s, id) => base ? bd(s, 'readwrite', x => x.delete(id)) : Promise.resolve(delete secours[s][id]);
const ecrire = (s, o, cle) => base ? bd(s, 'readwrite', x => cle ? x.put(o, cle) : x.put(o)) : Promise.resolve(secours[s][cle || o.id] = o);
const alerteStock = e => { console.error(e); toast('⚠️ Mémoire du téléphone pleine : libérez de la place'); };

/* État de l'application. R = constat ouvert, M = ses photos, croquis, signature, PDF. */
const E = { vue: 'accueil', etape: 1, R: null, M: null, liste: [], compte: null, chefs: [], numeros: [], chantiers: [], partages: [], niveau: 'RDC', zone: '', form: null, enLigne: navigator.onLine, resp: '', sugg: [] };
let minuteur = null;

function sauver() { clearTimeout(minuteur); minuteur = setTimeout(sauverMaintenant, 250); }
function sauverMaintenant() {
  clearTimeout(minuteur); minuteur = null;
  if (!E.R || E.R.statut !== 'brouillon') return Promise.resolve();
  E.R.maj = Date.now();
  return ecrire('constats', copie(E.R)).catch(alerteStock);
}
const sauverMedia = () => E.M ? ecrire('medias', { ...E.M }).catch(alerteStock) : Promise.resolve();
const memo = (cle, v) => ecrire('kv', v, cle).catch(alerteStock);

function change(f) { // toute modification du constat passe ici
  if (f) f(E.R);
  if (E.M && E.M.sig && E.R.sig.contenu !== contenuSigne(E.R)) {
    E.M.sig = ''; E.R.sig = { ...E.R.sig, at: '', contenu: '' };
    sauverMedia(); toast('Le constat a changé : à faire resigner');
  }
  sauver();
}

const constatNeuf = () => ({
  id: uid(), msgId: uid(), statut: 'brouillon', cree: Date.now(), maj: Date.now(), num: '', visite: '', date: jourISO(), dateAuto: jourISO(), debut: jourISO(), fin: '',
  addr: '', cp: '', ville: '', gps: '', client: '', contact: '', tech: E.compte && E.compte.tech || E.compte && E.compte.nom || '', email: '', resp: E.resp, envoi: 'email',
  reserves: { has: false, texte: '' }, travaux: [], sig: { nom: '', at: '', contenu: '', absent: false }, corrige: false
});
const mediaNeuf = id => ({ id, photos: [], croquis: [], sig: '', pdf: null });

function prendreNumero() {
  const mois = jourISO().slice(2, 4) + jourISO().slice(5, 7);
  let i = E.numeros.findIndex(n => String(n).startsWith(mois)); if (i < 0) i = 0;
  if (E.numeros.length) { const n = E.numeros.splice(i, 1)[0]; memo('numeros', E.numeros); return n; }
  // Réserve vide et pas de réseau : numéro provisoire unique, jamais de blocage
  const d = new Date(); return jourISO(d).slice(2).replace(/-/g, '') + '-' + deux(d.getHours()) + deux(d.getMinutes()) + deux(d.getSeconds());
}
// Le téléphone vient de recevoir de vrais numéros : le provisoire est remplacé, sauf si c'est déjà signé
function numeroDefinitif() {
  const r = E.R; if (!r || r.statut !== 'brouillon' || !r.numAuto || r.num !== r.numAuto || !/^\d{6}-\d{6}$/.test(r.num) || !E.numeros.length || E.M && E.M.sig) return;
  change(x => { x.num = x.numAuto = prendreNumero(); });
}
function rendreNumero(r) { // brouillon abandonné : le numéro resservira
  if (r.numAuto && r.num === r.numAuto && !r.corrige && /^\d{7}$/.test(r.num) && !E.numeros.includes(r.num) && !E.liste.some(x => x.id !== r.id && x.num === r.num)) { E.numeros.unshift(r.num); memo('numeros', E.numeros); }
}

// Reprise des données de l'ancienne version (brouillon, historique, file d'attente)
const conv = {
  sous: l => (l || []).map(c => ({ diam: c.diam === 'Autre' ? c.diamCustom : c.diam, nb: c.nb || 1, ep: c.ep || '' })),
  prots: x => ({ etai: !!x.etai, cp: !!x.cp, polyane: !!x.polyane }),
  blocs(blocs) {
    const out = [];
    (blocs || []).forEach(b => {
      const a = (type, x, plus) => out.push({ ...neuf[type](), id: uid(), type, niveau: b.niveau || 'RDC', zone: '', supp: x.supp || '', haut: x.haut || '', prots: conv.prots(x), ...plus });
      (b.carottages || []).forEach(x => a('car', x, { diam: x.diam === 'Autre' ? x.diamCustom : x.diam, nb: x.nb, ep: x.ep }));
      (b.sciages || []).forEach(x => a('sci', x, { long: x.ml, ep: x.prof }));
      (b.carbones || []).forEach(x => a('cb', x, { cbtype: x.type, nb: x.nbl || 1, long: x.ll, ori: x.ori }));
      (b.ouvertures || []).forEach(x => a('ouvcar', x, { larg: x.larg, long: x.long, ep: ((x.carottages || [])[0] || {}).ep || '', sous: conv.sous(x.carottages) }));
      (b.ouvsciages || []).forEach(x => a('ouvsci', x, { haut: '', larg: x.larg, long: x.haut, ep: ((x.coupes || [])[0] || {}).ep || '', ouvtype: x.typeOuv || '', blocs: x.nbBlocs, coupes: (x.coupes || []).map(c => ({ nb: c.nb || 1, long: c.ml, ep: c.ep })), sous: conv.sous(x.carottages) }));
      if (b.autres) a('note', {}, { genre: 'autre', texte: b.autres });
      if (b.obs) a('note', {}, { genre: 'obs', texte: b.obs });
    });
    return out;
  },
  constat(i, blocs, resp) {
    return { ...constatNeuf(), num: i.num || '', visite: i.visite || '', date: i.date || jourISO(), debut: i.date_debut || i.date || '', fin: i.date_fin || '', addr: i.addr || '', cp: i.addr_cp || '', ville: i.addr_ville || '', gps: i.addr_gps || '', client: i.client || '', tech: i.tech || '', email: i.email_client || '', resp: resp || '', envoi: i.envoi || 'email', reserves: i.reserves ? { has: !!i.reserves.has, texte: i.reserves.texte || '' } : { has: false, texte: '' }, travaux: conv.blocs(blocs) };
  }
};
async function reprendreAncien() {
  if (await lire('kv', 'repris')) return;
  const ls = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  try {
    const tech = localStorage.getItem('cb_tech'); if (tech) { E.compte = { ...(E.compte || {}), tech }; await ecrire('kv', E.compte, 'compte'); }
    const nums = ls('cb_num_reserve'); if (Array.isArray(nums) && nums.length) { E.numeros = nums.map(String); await ecrire('kv', E.numeros, 'numeros'); }
    for (const x of ls('cb_historique') || []) {
      const f = x.fullData; if (!f) continue;
      const r = { ...conv.constat(f.info || {}, f.blocs, (EQUIPE.find(e => e.nom === x.resp) || {}).id), statut: 'envoye', cree: x.id, maj: x.id };
      await ecrire('medias', { ...mediaNeuf(r.id), photos: (f.photos || []).map(p => ({ id: uid(), url: p.url, legende: p.caption || '', geo: p.geo })), croquis: ((f.info || {}).croquis || []).map(k => ({ id: uid(), titre: k.titre, url: k.url })) });
      await ecrire('constats', r); memoChantier(r);
    }
    const b = ls('cb_rapport');
    if (b && (b.blocs && b.blocs.length || b.info && b.info.addr)) { const r = conv.constat(b.info || {}, b.blocs, b.resp); if (b.reserves) r.reserves = b.reserves; await ecrire('constats', r); await ecrire('medias', mediaNeuf(r.id)); }
    if (base && base.objectStoreNames.contains('queue')) for (const q of await lireTout('queue')) { // rapports jamais partis
      const m = q.meta || {}, r = { ...constatNeuf(), msgId: 'ancien-' + q.id, statut: 'attente', cree: q.createdAt, maj: q.createdAt, num: String(m.num || ''), addr: m.addr, client: m.client, tech: m.tech, sig: { nom: '', at: '', contenu: '', absent: !m.cc } };
      r.colis = { to: m.to, cc: m.cc, num: m.num, date: m.date, debut: m.date, fin: m.date, addr: m.addr, client: m.client, tech: m.tech, responsable: m.responsable, envoi: m.envoi, reserves: m.reserves, photos: m.photos, filename: q.filename, lignes: [], metres: { niveaux: m.niveaux, nbCar: m.nbCar, mlCar: m.mlCar, mlSci: m.mlSci, m2Sci: m.m2Sci, nbCb: m.nbCb, mlCb: m.mlCb, nbOuv: m.nbOuv, m2Ouv: m.m2Ouv } };
      await ecrire('medias', { ...mediaNeuf(r.id), pdf: q.blob }); await ecrire('constats', r); await effacer('queue', q.id);
    }
    await ecrire('kv', true, 'repris');
    ['cb_rapport', 'cb_historique', 'cb_tech', 'cb_num_reserve', 'cb_chefs'].forEach(k => localStorage.removeItem(k));
  } catch (e) { console.error('Reprise', e); }
}

function memoChantier(r) {
  if (!r.addr) return;
  const cle = x => (x.addr + '|' + x.client).toLowerCase();
  E.chantiers = [{ addr: r.addr, cp: r.cp, ville: r.ville, gps: r.gps, client: r.client, contact: r.contact, email: r.email, resp: r.resp, num: r.num, visite: r.visite }, ...E.chantiers.filter(x => cle(x) !== cle(r))].slice(0, 40);
  memo('chantiers', E.chantiers);
}
async function rafraichirListe() {
  const l = (await lireTout('constats')).sort((a, b) => b.maj - a.maj);
  // On garde les 30 derniers envoyés ; un constat non envoyé n'est JAMAIS effacé
  for (const r of l.filter(x => x.statut === 'envoye').slice(NB_HISTORIQUE)) { await effacer('constats', r.id); await effacer('medias', r.id); l.splice(l.indexOf(r), 1); }
  E.liste = l;
}

// ═══ 4. ÉCRANS ══════════════════════════════════════════════════
function toast(msg, action, fn) {
  const z = $('#toast'); z.innerHTML = h`<div><span>${msg}</span>${action && h`<button type="button">${action}</button>`}</div>`.__h;
  if (action) z.querySelector('button').onclick = () => { z.innerHTML = ''; fn(); };
  clearTimeout(toast.t); toast.t = setTimeout(() => { z.innerHTML = ''; }, action ? 6000 : 3200);
}
let dernierEcran = '';
function afficher() {
  const ecran = E.vue + E.etape, y = window.scrollY;
  $('#app').innerHTML = (E.vue === 'accueil' ? accueil() : E.vue === 'code' ? ecranCode() : E.vue === 'fini' ? ecranFini() : constat()).__h;
  window.scrollTo(0, ecran === dernierEcran ? y : 0);
  dernierEcran = ecran;
}
const entete = (titre, sous, retour) => h`<header>${retour && h`<button class="rond" data-a="${retour}" aria-label="Retour">←</button>`}<div class="t">${titre}${sous && h`<small>${sous}</small>`}</div></header>`;

const ETATS = { brouillon: ['En cours', 'a'], attente: ['À envoyer', 'a'], refus: ['À corriger', 'r'], envoye: ['Envoyé', 'v'] };
function accueil() {
  const carte = r => h`<button class="rap" data-a="${r.statut === 'brouillon' ? 'ouvrir' : 'detail'}" data-v="${r.id}"><span class="li" style="align-items:center"><b>${r.addr || 'Constat sans adresse'}</b><span class="et fixe ${r.nonRecu ? 'r' : ETATS[r.statut][1]}">${r.nonRecu ? 'Non reçu' : ETATS[r.statut][0]}</span></span><span class="s">${numComplet(r)} · ${r.client || 'client ?'} · ${dateFr(jourISO(new Date(r.maj)))}</span></button>`;
  const en = E.liste.filter(r => r.statut !== 'envoye'), ok = E.liste.filter(r => r.statut === 'envoye'), att = en.filter(r => r.statut === 'attente').length;
  const installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return h`${entete('CHOK’BETON', E.compte && E.compte.nom ? E.compte.nom : 'Constats de chantier')}<main>
    ${!base && h`<div class="info r"><b>Navigation privée :</b> rien n’est conservé si vous fermez. Ouvrez l’appli normalement.</div>`}
    ${essai() && h`<div class="info"><b>Version d’essai :</b> les constats vont au responsable CHOK’BETON, pas au client.</div>`}
    ${!peutEnvoyer() && h`<button class="info b large" style="text-align:left;font-weight:600" data-a="code">Entrez votre code personnel pour pouvoir envoyer →</button>`}
    ${!E.enLigne && h`<div class="info">Pas de réseau : continuez normalement, tout partira au retour du réseau.</div>`}
    <button class="b p large" style="min-height:66px;font-size:20px;margin-bottom:14px" data-a="nouveau">+ Nouveau constat</button>
    ${en.length > 0 && h`<h2>À terminer ${att > 0 && E.enLigne && h`<button class="lien" data-a="vider">Envoyer maintenant</button>`}</h2>${en.map(carte)}`}
    ${ok.length > 0 && h`<h2 style="margin-top:16px">Envoyés <button class="lien" data-a="toutEffacer">Tout effacer</button></h2>${ok.map(carte)}`}
    ${!E.liste.length && h`<p style="text-align:center;color:var(--gris);padding:18px">Vos constats apparaîtront ici.</p>`}
    ${!installee && h`<div class="info" style="margin-top:14px"><b>Installez l’appli</b> pour ne rien perdre.<br>iPhone : Partager → « Sur l’écran d’accueil ». Android : menu ⋮ → « Installer l’application ».</div>`}
    <p style="text-align:center;color:var(--gris);font-size:13px;padding:12px">${VERSION} · <button class="lien" data-a="code">Mon code</button></p></main>`;
}
function ecranCode() {
  return h`${entete('Votre code personnel', '', 'accueil')}<main><div class="carte">
    <p style="margin-bottom:12px">Il est donné par la direction. À entrer <b>une seule fois</b> sur ce téléphone.</p>
    <label class="c"><span>Code</span><input type="text" id="code" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX" value="${E.compte && E.compte.code || ''}" style="font-size:24px;font-weight:800;text-align:center;letter-spacing:.08em"></label>
    <div id="code-err"></div><button class="b p large" data-a="validerCode">Valider</button></div></main>`;
}
function ecranFini() {
  const r = E.liste.find(x => x.id === E.finiId) || {}, env = r.statut === 'envoye', ref = r.statut === 'refus';
  return h`${entete('Constat ' + numComplet(r))}<main><div class="carte" style="text-align:center;padding:30px 16px">
    <div style="font-size:54px;line-height:1.2">${env ? '✅' : ref ? '⚠️' : '⏳'}</div>
    <p style="font-size:21px;font-weight:800;margin:8px 0">${env ? 'C’est envoyé' : ref ? 'L’envoi est refusé' : E.envoiEnCours ? 'Envoi en cours…' : 'Enregistré, partira tout seul'}</p>
    <p style="color:var(--gris)">${env && r.essai ? 'Version d’essai : envoyé à ' + r.colis.responsable + ' seulement, pas par le client.' : env ? (r.colis && r.colis.cc ? 'Envoyé à ' + r.colis.to + ' et ' + r.colis.responsable + '.' : 'Envoyé à ' + (r.colis || {}).responsable + '.') : ref ? r.erreur : 'Le constat est en sécurité sur ce téléphone. Vous pouvez continuer à travailler.'}</p>
    ${ref && h`<button class="b p large" style="margin-top:14px" data-a="detail" data-v="${r.id}">Corriger</button>`}
    ${!env && !peutEnvoyer() && h`<button class="b n large" style="margin-top:14px" data-a="code">Entrer mon code pour l’envoyer</button>`}</div>
    <button class="b p large" data-a="nouveau" style="margin-bottom:10px">+ Nouveau constat</button><button class="b large" data-a="accueil">Accueil</button></main>`;
}

// Chantiers de ce téléphone, puis ceux de l'entreprise. La liste choisie est TOUJOURS celle qui est à l'écran.
const cleCh = c => (c.addr + '|' + c.client).toLowerCase();
const chantiersConnus = () => E.connus = [...E.chantiers, ...E.partages.filter(p => !E.chantiers.some(c => cleCh(c) === cleCh(p)))];
const champ = (lib, cle, o = {}) => h`<label class="c"><span>${lib}</span><input type="${o.type || 'text'}" data-c="${cle}" value="${E.R[cle]}" placeholder="${o.ph || ''}" autocomplete="off" ${brut(o.attr || '')}></label>`;
function constat() {
  const r = E.R, nb = manqueConstat(r, E.M);
  const pret = e => !nb.some(m => m[1] === e);
  return h`${entete(r.addr || 'Nouveau constat', 'N° ' + numComplet(r) + (r.corrige ? ' · correction' : ''), 'accueil')}
    <nav class="onglets">${[[1, 'Chantier'], [2, 'Travaux'], [3, 'Signer']].map(([i, n]) => h`<button data-a="etape" data-v="${i}" class="${E.etape === i ? 'on' : ''}">${n}${i < 3 && pret(i) ? ' ✓' : ''}</button>`)}</nav>
    <main>${E.etape === 1 ? etape1() : E.etape === 2 ? etape2() : etape3()}</main>`;
}

function etape1() {
  const r = E.R, vide = !r.addr && !r.client;
  const autre = r.tech && E.chefs.length && !E.chefs.includes(r.tech) || E.techAutre;
  const connus = chantiersConnus();
  return h`${vide && connus.length > 0 && h`<div class="carte"><h2>Un chantier déjà connu ?</h2>
      ${connus.slice(0, 4).map((c, i) => h`<button class="rap" style="background:var(--fond)" data-a="chantier" data-v="${i}"><b>${c.addr}</b><span class="s">${c.client}${c.num ? ' · visite ' + (Math.max(1, parseInt(c.visite, 10) || 1) + 1) : ''}</span></button>`)}
      ${connus.length > 4 && h`<button class="lien" data-a="tousChantiers">Voir les ${connus.length} chantiers</button>`}</div>`}
    <div class="carte">
      <label class="lib" for="addr">Adresse du chantier</label>
      <div class="li" style="margin-bottom:12px"><input type="text" id="addr" data-c="addr" value="${r.addr}" placeholder="12 rue de la Paix, Paris" autocomplete="off"><button class="b n fixe" data-a="gps" aria-label="Utiliser ma position">📍 Ici</button></div>
      <div class="sugg" id="s-addr"></div>
      ${champ('Client', 'client', { ph: 'Entreprise' })}<div class="sugg" id="s-client"></div>
      ${champ('Responsable du client sur place (optionnel)', 'contact', { ph: 'Nom, téléphone' })}
      <div class="li">${champ('Du', 'debut', { type: 'date' })}${champ('Au', 'fin', { type: 'date' })}</div>
    </div>
    <div class="carte">
      <label class="c"><span>Chef d’équipe</span><select data-a2="tech"><option value="">— Choisir —</option>${E.chefs.map(n => h`<option ${brut(!autre && n === r.tech ? 'selected' : '')}>${n}</option>`)}<option value="*" ${brut(autre || !E.chefs.length ? 'selected' : '')}>Autre nom…</option></select></label>
      ${(autre || !E.chefs.length) && champ('Nom du chef d’équipe', 'tech', { ph: 'NOM Prénom' })}
      <details ${brut(E.plus ? 'open' : '')}><summary class="lien" data-a="plus" style="padding:8px 0">Numéro, visite, date</summary>
        <div class="li" style="margin-top:8px">${champ('N° du constat', 'num')}${champ('Visite n°', 'visite', { ph: '1', attr: 'inputmode="numeric"' })}</div>
        ${champ('Date du constat', 'date', { type: 'date' })}</details>
    </div>
    <button class="lien" style="color:var(--rouge);width:100%" data-a="oterBrouillon">Supprimer ce brouillon</button>
    <div class="bas"><div><button class="b p large" data-a="etape" data-v="2">Suivant : les travaux</button></div></div>`;
}

const niveauxVus = () => [...NIVEAUX, ...new Set(E.R.travaux.map(t => t.niveau).concat(E.niveau).filter(n => n && !NIVEAUX.includes(n)))];
// Tous les étages d'un coup d'œil : une ligne de sous-sols, puis les étages 5 par 5, puis les noms longs
const grilleNiveaux = (sel, act, sauf) => {
  const b = n => { const c = E.R.travaux.filter(t => t.niveau === n).length; return h`<button class="pu ${n === sel ? 'on' : ''}" data-a="${act}" data-v="${n}" ${sauf && h`data-k="${sauf}"`}>${n}${c > 0 && h`<sup>${c}</sup>`}</button>`; };
  const l = niveauxVus().filter(n => n !== sauf), court = n => /^(SS|RD|R\+)/.test(n) && NIVEAUX.includes(n);
  return h`<div class="etages"><div class="gr">${l.filter(court).map(b)}</div><div class="puces">${l.filter(n => !court(n)).map(b)}${!sauf && h`<button class="pu" data-a="${act}Autre">Autre…</button>`}</div></div>`;
};
const zones = () => [...new Set(E.R.travaux.map(t => t.zone).filter(Boolean))];

function etape2() {
  const r = E.R, M = E.M, gr = [];
  trier(r.travaux).forEach(t => { const d = gr[gr.length - 1]; d && d.n === t.niveau ? d.l.push(t) : gr.push({ n: t.niveau, l: [t] }); });
  return h`<div class="carte"><div class="lib">Où ?</div>${grilleNiveaux(E.niveau, 'niveau')}
      <div class="lib" style="margin-top:8px">Qu’avez-vous fait ?</div>
      <div class="gr g3">${['car', 'sci', 'ouvcar', 'cb', 'att', 'note'].map(t => h`<button class="tuile" data-a="ajouter" data-v="${t}">${icone(t)}${TYPES[t].nom}</button>`)}</div></div>
    ${gr.length > 0 && h`<div class="carte" style="padding-top:4px">${gr.map(g => h`<div class="niv"><span>${g.n}</span><button class="lien" data-a="copierNiveau" data-v="${g.n}">Copier vers…</button></div>
      ${g.l.map(t => { const L = lignes(t); return h`<div class="lg"><button class="d" data-a="modifier" data-v="${t.id}"><b>${L[0].des}</b>${t.zone && h`<span>📍 ${t.zone}</span>`}${L.slice(1).map(l => h`<span>${l.des}</span>`)}${L[0].prot && h`<span>${L[0].prot}</span>`}</button><button class="ic" data-a="doubler" data-v="${t.id}" aria-label="Dupliquer">⧉</button><button class="ic" data-a="oter" data-v="${t.id}" aria-label="Supprimer">✕</button></div>`; })}`)}</div>`}
    <div class="carte"><h2>Photos <small>${M.photos.length}/${NB_PHOTOS}</small></h2>
      ${M.photos.length > 0 && h`<div class="photos" style="margin-bottom:10px">${M.photos.map(p => h`<div><img src="${p.url}" alt=""><button class="x" data-a="oterPhoto" data-v="${p.id}" aria-label="Supprimer la photo">✕</button><input type="text" data-legende="${p.id}" value="${p.legende}" placeholder="Légende" aria-label="Légende"></div>`)}</div>`}
      ${M.photos.length < NB_PHOTOS && h`<div class="li"><button class="b" data-a="photo">📷 Photo</button><button class="b" data-a="galerie">Galerie</button></div>`}
      <h2 style="margin:16px 0 10px">Croquis</h2>
      ${M.croquis.length > 0 && h`<div class="photos" style="margin-bottom:10px">${M.croquis.map(k => h`<div><img src="${k.url}" alt="${k.titre}" data-a="croquis" data-v="${k.id}"><button class="x" data-a="oterCroquis" data-v="${k.id}" aria-label="Supprimer le croquis">✕</button><small>${k.titre}</small></div>`)}</div>`}
      <button class="b large" data-a="croquis">✏️ Dessiner un croquis</button></div>
    <div class="bas"><div><button class="b p large" data-a="etape" data-v="3">Suivant : faire signer</button></div></div>`;
}

const recap = r => { let ou = null; return h`<table class="rec">${toutesLignes(r).map(l => { const ici = [l.niveau, l.zone].filter(Boolean).join(' · '), tete = ici !== ou; ou = ici; return h`${tete && h`<tr class="k"><td colspan="2">${ici}</td></tr>`}<tr><td style="${l.sous ? 'padding-left:14px;color:var(--gris)' : ''}">${l.des}${l.prot && h`<br><small style="color:var(--gris)">${l.prot}</small>`}</td><td>${l.unite && fr(l.qte) + ' ' + l.unite}</td></tr>`; })}</table>`; };
function etape3() {
  const r = E.R, m = manqueConstat(r, E.M), wa = r.envoi === 'whatsapp';
  return h`<div class="carte"><h2>Ce que le client signe <button class="lien" data-a="apercu">Voir le PDF</button></h2>
      ${r.travaux.length ? recap(r) : h`<p style="color:var(--gris)">Aucun travail saisi.</p>`}</div>
    <div class="carte"><h2>Le client</h2>
      <button class="pu ${r.reserves.has ? 'on' : ''}" style="width:100%;margin-bottom:10px" data-a="reserves">${r.reserves.has ? '✓ ' : ''}Il a des réserves</button>
      ${r.reserves.has && h`<label class="c"><span>Ses réserves</span><textarea data-c="reserves" placeholder="Ex. : trémie 5 cm trop large côté nord">${r.reserves.texte}</textarea></label>`}
      ${r.sig.absent ? h`<div class="info">Client absent : le constat part sans signature, à votre responsable seulement.<br><button class="lien" data-a="absent">Le client est là</button></div>`
      : E.M.sig ? h`<div class="info v" style="display:flex;align-items:center;gap:10px"><img src="${E.M.sig}" alt="Signature" style="height:58px;max-width:45%;object-fit:contain;background:#fff;border-radius:6px"><span style="flex:1"><b>${r.sig.nom}</b><br>signé à ${heureFr(r.sig.at)}</span><button class="lien" data-a="signer">Refaire</button></div>`
      : h`<div class="li"><button class="b n" data-a="signer">✍️ Faire signer</button><button class="b" data-a="absent">Client absent</button></div>`}</div>
    <div class="carte"><h2>Envoi</h2>
      <div class="lib">Responsable CHOK’BETON</div><div class="gr g3" style="margin-bottom:12px">${EQUIPE.map(e => h`<button class="pu ${r.resp === e.id ? 'on' : ''}" style="font-size:15px" data-a="resp" data-v="${e.id}">${e.nom}</button>`)}</div>
      ${!r.sig.absent && h`<div class="gr g2" style="margin-bottom:12px"><button class="pu ${!wa ? 'on' : ''}" data-a="envoi" data-v="email">Email</button><button class="pu ${wa ? 'on' : ''}" data-a="envoi" data-v="whatsapp">WhatsApp</button></div>
      ${champ(wa ? 'Email du client (optionnel)' : 'Email du client', 'email', { type: 'email', ph: 'client@exemple.fr', attr: 'autocapitalize="off" spellcheck="false"' })}`}</div>
    <div id="manques">${blocManques(m)}</div>
    <div class="bas"><div><button class="b v large" id="btn-envoi" data-a="envoyer">${wa && !r.sig.absent ? 'Partager sur WhatsApp' : 'Envoyer le constat'}</button></div></div>`;
}
const blocManques = m => m.length > 0 && h`<div class="carte"><h2>Il manque</h2>${m.map(x => h`<button class="manque" data-a="etape" data-v="${x[1]}">${x[0]}${x[1] !== 3 && ' →'}</button>`)}</div>`;

// ── Feuille (fenêtre du bas) ──
function feuille(contenu, plein) { const f = $('#feuille'); f.className = 'on'; document.body.style.overflow = 'hidden'; f.innerHTML = h`<div class="f ${plein ? 'plein' : ''}" role="dialog" aria-modal="true">${contenu}</div>`.__h; }
function fermer() { $('#feuille').className = ''; $('#feuille').innerHTML = ''; document.body.style.overflow = ''; E.form = null; E.dessin = null; }
const teteF = t => h`<div class="h"><span>${t}</span><button class="rond" data-a="fermer" aria-label="Fermer">✕</button></div>`;

// ── Saisie d'un travail ──
const puces = (vals, sel, cle, classe) => h`<div class="${classe || 'puces'}">${vals.map(v => { const [k, n] = Array.isArray(v) ? v : [v, v]; return h`<button class="pu ${String(sel) === String(k) ? 'on' : ''}" data-a="f" data-k="${cle}" data-v="${k}">${n}</button>`; })}</div>`;
const saisie = (cle, val, unite, ph) => h`<div class="unite"><input type="text" inputmode="decimal" data-f="${cle}" value="${val}" placeholder="${ph || ''}" aria-label="${unite}"><i>${unite}</i></div>`;
const bloc = (lib, c) => h`<div class="bl"><div class="lib">${lib}</div>${c}</div>`;
const compteur = (cle, v) => h`<div class="compteur"><button data-a="pas" data-k="${cle}" data-v="-1" aria-label="Moins">−</button><input type="text" inputmode="numeric" data-f="${cle}" value="${v}" aria-label="Nombre"><button data-a="pas" data-k="${cle}" data-v="1" aria-label="Plus">+</button></div>`;

function formulaire() {
  const F = E.form, t = F.t, voile = t.supp && t.supp !== 'plancher';
  const ep = bloc('Épaisseur', h`${puces(EPAISSEURS, t.ep, 'ep', 'gr')}<div style="margin-top:7px">${saisie('ep', t.ep, 'cm', 'Autre épaisseur')}</div>`);
  const supp = bloc('Dans quoi ?', h`${puces(Object.entries(SUPPORTS), t.supp, 'supp', 'gr g3')}${voile && h`<div style="margin-top:7px">${saisie('haut', t.haut, 'm', 'Hauteur du sol (optionnel)')}</div>`}`);
  const prots = cles => bloc('Protections (optionnel)', h`<div class="puces">${cles.map(k => h`<button class="pu ${t.prots[k] ? 'on' : ''}" style="font-size:15px" data-a="prot" data-v="${k}">${PROTS[k]}</button>`)}</div>`);
  const toutes = t.prots && prots(Object.keys(PROTS));
  const sousCar = h`${(t.sous || []).map((c, i) => h`<div class="li" style="margin-bottom:7px"><div class="unite"><input type="text" inputmode="numeric" data-f="sous.${i}.nb" value="${c.nb}" placeholder="?" aria-label="Nombre"><i>nb</i></div><div class="unite"><input type="text" inputmode="numeric" list="diams" data-f="sous.${i}.diam" value="${c.diam}" aria-label="Diamètre en mm"><i>Ø</i></div><div class="unite"><input type="text" inputmode="decimal" data-f="sous.${i}.ep" value="${c.ep}" placeholder="${t.ep}" aria-label="Épaisseur"><i>cm</i></div><button class="ic fixe" data-a="sousOter" data-k="sous" data-v="${i}" aria-label="Supprimer">✕</button></div>`)}<datalist id="diams">${DIAMS.map(d => h`<option value="${d}">`)}</datalist><button class="b fin" data-a="sousPlus" data-k="sous">+ Carottage</button>`;
  let c;
  if (t.type === 'car') c = h`${bloc('Diamètre (mm)', h`${puces(DIAMS, t.diam, 'diam', 'gr')}<div style="margin-top:7px">${saisie('diam', DIAMS.includes(Number(t.diam)) ? '' : t.diam, 'mm', 'Autre diamètre')}</div>`)}${bloc('Combien ?', compteur('nb', t.nb))}${ep}${supp}${toutes}`;
  else if (t.type === 'sci') c = h`${bloc('Longueur d’un trait', saisie('long', t.long, 'm', '3,50'))}${bloc('Combien de traits ?', compteur('nb', t.nb))}${ep}${supp}${toutes}`;
  else if (t.type === 'cb') c = h`${bloc('Type', puces(LAMELLES, t.cbtype, 'cbtype', 'gr'))}${bloc('Combien ?', compteur('nb', t.nb))}${bloc('Longueur d’une lamelle', saisie('long', t.long, 'm', '4'))}${bloc('Pose', puces([['horizontal', 'Horizontale'], ['vertical', 'Verticale']], t.ori, 'ori', 'gr g2'))}${prots(['polyane'])}`;
  else if (t.type === 'att') c = h`${bloc('Durée', h`${puces([['0.5', '30 min'], ['1', '1 h'], ['1.5', '1 h 30'], ['2', '2 h'], ['4', '4 h']], t.heures, 'heures', 'gr')}<div style="margin-top:7px">${saisie('heures', t.heures, 'h', 'Autre durée')}</div>`)}${bloc('Pourquoi ?', h`<div class="puces" style="margin-bottom:7px">${['Coupure d’eau', 'Coupure électrique', 'Accès bloqué', 'Zone non prête'].map(x => h`<button class="pu" style="font-size:15px" data-a="motif" data-v="${x}">${x}</button>`)}</div><textarea data-f="texte" placeholder="Quai bloqué de 10h à 11h30">${t.texte}</textarea>`)}`;
  else if (t.type === 'note') c = h`${puces([['autre', 'Autre travail'], ['obs', 'Observation']], t.genre, 'genre', 'gr g2')}<div class="bl" style="margin-top:12px"><textarea data-f="texte" style="min-height:130px" placeholder="Écrivez, ou parlez avec le micro 🎤 du clavier" aria-label="Texte">${t.texte}</textarea></div>`;
  else c = h`${!F.edit && h`<div class="bl">${puces([['ouvcar', 'Par carottages'], ['ouvsci', 'Par sciage']], t.type, 'type', 'gr g2')}</div>`}
    ${bloc('Dimensions', h`<div class="li">${saisie('larg', t.larg, 'cm', '90')}${saisie('long', t.long, 'cm', '210')}</div>`)}${bloc('Combien d’ouvertures ?', compteur('nb', t.nb))}${ep}${supp}
    ${t.type === 'ouvsci' && h`${bloc('Type (optionnel)', puces([['porte', 'Porte'], ['agrandissement', 'Agrandissement']], t.ouvtype, 'ouvtype', 'gr g2'))}
      ${bloc('Traits de sciage, au total', h`${t.coupes.map((k, i) => h`<div class="li" style="margin-bottom:7px"><div class="unite"><input type="text" inputmode="numeric" data-f="coupes.${i}.nb" value="${k.nb}" aria-label="Nombre"><i>nb</i></div><div class="unite"><input type="text" inputmode="decimal" data-f="coupes.${i}.long" value="${k.long}" placeholder="2,10" aria-label="Longueur"><i>m</i></div><div class="unite"><input type="text" inputmode="decimal" data-f="coupes.${i}.ep" value="${k.ep}" placeholder="${t.ep}" aria-label="Épaisseur"><i>cm</i></div><button class="ic fixe" data-a="sousOter" data-k="coupes" data-v="${i}" aria-label="Supprimer">✕</button></div>`)}<button class="b fin" data-a="sousPlus" data-k="coupes">+ Trait</button>`)}
      ${bloc('Blocs évacués (optionnel)', saisie('blocs', t.blocs, 'blocs', '4'))}`}
    ${bloc(t.type === 'ouvsci' ? 'Carottages (optionnel)' : 'Carottages, au total', sousCar)}${toutes}`;
  const tete = $('#feuille .m'), y = tete ? tete.scrollTop : 0;
  feuille(h`${teteF((F.edit ? 'Modifier : ' : '') + TYPES[t.type].nom)}<div class="m"><div class="bl">${F.choix ? grilleNiveaux(t.niveau, 'fNiveau') : h`<button class="etage" data-a="fChoix"><span>Étage : <b>${t.niveau}</b></span><i>Changer</i></button>`}
      <input type="text" data-f="zone" value="${t.zone}" list="zones" placeholder="Zone (optionnel) : file 5, local S3, escalier 10" aria-label="Zone" autocomplete="off"><datalist id="zones">${zones().map(z => h`<option value="${z}">`)}</datalist></div>${c}</div>
    <div class="b0" style="display:block"><div class="resume" id="resume"></div><div class="li">${F.edit ? h`<button class="b p large" data-a="ok">Enregistrer</button>` : h`<button class="b" data-a="fermer">Terminé</button><button class="b p" style="flex:2" data-a="ok">Ajouter</button>`}</div></div>`);
  $('#feuille .m').scrollTop = y;
  majResume();
}
function majResume() {
  const F = E.form, z = $('#resume'); if (!z) return;
  const m = manqueTravail(F.t), L = m ? [] : lignes(F.t);
  z.textContent = m ? (F.nb ? '✓ ' + F.nb + ' ajouté' + s_(F.nb) + ' · ' : '') + m : F.t.niveau + ' · ' + L[0].des + (L[0].unite ? ' = ' + fr(L[0].qte) + ' ' + L[0].unite : '');
}

// ═══ 5. ACTIONS ═════════════════════════════════════════════════
async function ouvrir(id, etape) {
  const r = await lire('constats', id); if (!r) return;
  E.R = r; E.M = { ...mediaNeuf(id), ...(await lire('medias', id) || {}) }; E.vue = 'constat'; E.techAutre = false; E.plus = false;
  E.etape = etape || (r.travaux.length ? 2 : 1); const d = r.travaux[r.travaux.length - 1]; E.niveau = d ? d.niveau : 'RDC'; E.zone = d ? d.zone : '';
  numeroDefinitif(); afficher();
}
async function creer(r, media) {
  E.R = r; E.M = media || mediaNeuf(r.id); E.vue = 'constat'; E.etape = 1; E.niveau = 'RDC'; E.zone = ''; E.techAutre = false; E.plus = false;
  E.liste.unshift(copie(r)); await sauverMaintenant(); await sauverMedia(); afficher();
}
// Une légende tapée juste avant de quitter l'écran est enregistrée quand même
function finirLegende() { if (!poserPhotos.t) return Promise.resolve(); clearTimeout(poserPhotos.t); poserPhotos.t = null; return sauverMedia(); }
// Les photos se préparent en arrière-plan : si le chef a rouvert le constat entre-temps, on complète la version enregistrée
async function rangerPhotos(M, l) {
  if (E.M === M) return ecrire('medias', { ...M }).catch(alerteStock);
  const x = E.M && E.M.id === M.id ? E.M : await lire('medias', M.id); if (!x) return;
  l.forEach(p => { const q = x.photos.find(z => z.id === p.id); if (q) q.geo = p.geo; else if (!x.pdf) x.photos.push(p); });
  return ecrire('medias', { ...x }).catch(alerteStock);
}
function poserPhotos(fichiers) {
  const place = NB_PHOTOS - E.M.photos.length, M = E.M, l = [...fichiers].slice(0, place); if (!l.length) return;
  toast('Photo en préparation…'); E.photosEnCours = (E.photosEnCours || 0) + 1;
  const lieu = position(), niveau = E.niveau;
  Promise.all(l.map(f => new Promise(ok => {
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      const k = Math.min(1, PHOTO_MAX / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u); ok({ id: uid(), url: c.toDataURL('image/jpeg', PHOTO_Q), legende: niveau, geo: { at: f.lastModified || Date.now() } });
    };
    im.onerror = () => { URL.revokeObjectURL(u); ok(null); }; im.src = u;
  }))).then(async p => {
    const ok = p.filter(Boolean); M.photos.push(...ok); E.photosEnCours--; await rangerPhotos(M, ok);
    toast(ok.length < l.length ? 'Une photo est illisible' : ok.length + ' photo' + s_(ok.length) + ' ajoutée' + s_(ok.length)); if (E.vue === 'constat' && !E.form && !E.dessin) afficher();
    // La position arrive ensuite, sans faire attendre. Une photo ancienne (galerie) n'est pas prise ici : pas de position.
    const g = await lieu; if (g) { ok.forEach(x => { if (Date.now() - x.geo.at < 15 * 60000) Object.assign(x.geo, g); }); rangerPhotos(M, ok); }
  });
}
let posMemo = null;
function position() {
  return new Promise(ok => {
    if (!navigator.geolocation) return ok(null);
    if (posMemo && Date.now() - posMemo.t < 300000) return ok(posMemo.p);
    navigator.geolocation.getCurrentPosition(p => { posMemo = { t: Date.now(), p: { lat: p.coords.latitude, lng: p.coords.longitude } }; ok(posMemo.p); }, () => ok(null), { enableHighAccuracy: true, timeout: 9000, maximumAge: 300000 });
  });
}
function choisirAdresse(f) {
  const p = f.properties, c = f.geometry.coordinates;
  change(r => { r.addr = p.label; r.cp = p.postcode || ''; r.ville = p.city || ''; r.gps = c[1].toFixed(5) + ', ' + c[0].toFixed(5); });
}
let sTimer, sTour = 0;
function suggerer(cle, q) {
  const z = $('#s-' + cle); clearTimeout(sTimer); if (!z) return; const tour = ++sTour;
  if (cle === 'client') {
    const l = [...new Map([...E.chantiers, ...E.partages].filter(c => c.client && q && c.client.toLowerCase().includes(q.toLowerCase()) && c.client !== q).map(c => [c.client.toLowerCase(), c])).values()].slice(0, 4); E.sugg = l;
    z.innerHTML = h`${l.map((c, i) => h`<button data-a="suggClient" data-v="${i}">${c.client}<small>${c.email}</small></button>`)}`.__h; return;
  }
  if (q.trim().length < 3) { z.innerHTML = ''; return; }
  sTimer = setTimeout(async () => {
    let l = []; try { l = (await (await fetch(GEOCODE + '/search?index=address&autocomplete=1&limit=5&q=' + encodeURIComponent(q))).json()).features || []; } catch (e) { /* sans réseau : saisie libre */ }
    if (tour !== sTour || !$('#s-addr')) return; E.sugg = l;
    $('#s-addr').innerHTML = h`${l.map((f, i) => h`<button data-a="suggAddr" data-v="${i}">${f.properties.name}<small>${f.properties.postcode} ${f.properties.city}</small></button>`)}`.__h;
  }, 280);
}
function demanderNiveau() { const n = (prompt('Quel niveau ou quel endroit ?', '') || '').trim().slice(0, 30); return n; }
function poserF(chemin, v) { const p = chemin.split('.'); let o = E.form.t; while (p.length > 1) o = o[p.shift()]; o[p[0]] = v; }

const A = {
  async accueil() { await finirLegende(); await sauverMaintenant(); E.R = E.M = null; E.vue = 'accueil'; fermer(); await rafraichirListe(); afficher(); },
  nouveau() { const r = constatNeuf(); r.num = r.numAuto = prendreNumero(); creer(r); synchro(); },
  ouvrir(v) { ouvrir(v); },
  async etape(v) {
    E.etape = +v; const r = E.R, auj = jourISO();
    // Constat commencé lundi, signé vendredi : les dates suivent, sauf si elles ont été choisies
    if (E.etape === 3 && !E.M.sig) {
      if (r.debut && (!r.fin || r.fin === r.finAuto)) r.fin = r.finAuto = auj < r.debut ? r.debut : auj;
      if (r.date === r.dateAuto) r.date = r.dateAuto = auj;
      sauver();
    }
    afficher();
  },
  plus(v, el, ev) { E.plus = !E.plus; },
  chantier(v) {
    const c = E.connus[v]; if (!c) return;
    fermer();
    change(r => { ['addr', 'cp', 'ville', 'gps', 'client', 'contact', 'email'].forEach(k => { r[k] = c[k] || ''; }); if (c.resp) r.resp = c.resp; if (c.num) { rendreNumero(r); r.num = c.num; r.numAuto = ''; r.visite = String(Math.max(1, parseInt(c.visite, 10) || 1) + 1); } });
    E.etape = 2; afficher(); toast(c.num ? 'Chantier repris — visite ' + E.R.visite : 'Chantier repris');
  },
  tousChantiers() {
    const connus = chantiersConnus();
    feuille(h`${teteF('Chantiers connus')}<div class="m">${connus.map((c, i) => h`<button class="rap" data-a="chantier" data-v="${i}"><b>${c.addr}</b><span class="s">${c.client}</span></button>`)}</div>`);
  },
  async gps(v, el) {
    el.disabled = true; el.textContent = '…'; const R = E.R, g = await position();
    if (E.R !== R) return;
    if (!g) toast('Position introuvable : écrivez l’adresse');
    else {
      let f = null; try { f = ((await (await fetch(GEOCODE + '/reverse?index=address&limit=1&lon=' + g.lng + '&lat=' + g.lat)).json()).features || [])[0]; } catch (e) { /* hors ligne */ }
      if (E.R !== R) return;
      if (f) choisirAdresse(f); else { change(r => { r.gps = g.lat.toFixed(5) + ', ' + g.lng.toFixed(5); }); toast('Position gardée : écrivez l’adresse'); }
    }
    if (E.vue === 'constat' && E.etape === 1) afficher();
  },
  suggAddr(v) { choisirAdresse(E.sugg[v]); afficher(); },
  suggClient(v) { const c = E.sugg[v]; change(r => { r.client = c.client; if (!r.email) r.email = c.email || ''; if (!r.contact) r.contact = c.contact || ''; }); afficher(); },

  // Travaux
  niveau(v) { E.niveau = v; E.zone = ''; afficher(); },
  niveauAutre() { const n = demanderNiveau(); if (n) A.niveau(n); },
  fChoix() { E.form.choix = true; formulaire(); },
  fNiveau(v) { E.form.choix = false; E.form.t.niveau = v; if (!E.form.edit) E.form.t.zone = ''; formulaire(); },
  fNiveauAutre() { const n = demanderNiveau(); if (n) A.fNiveau(n); },
  ajouter(type) {
    const prec = [...E.R.travaux].reverse().find(t => t.type === type), t = { ...neuf[type](), type, id: uid(), niveau: E.niveau, zone: E.zone };
    // On reprend l'épaisseur, le support et les protections de la ligne d'avant
    if (prec && 'ep' in t) Object.assign(t, { ep: prec.ep, supp: prec.supp, haut: prec.haut, prots: { ...prec.prots } });
    E.form = { t, edit: false, nb: 0 }; formulaire();
  },
  modifier(id) { const t = E.R.travaux.find(x => x.id === id); E.form = { t: copie(t), edit: true, nb: 0, avant: JSON.stringify(t) }; formulaire(); },
  f(v, el) {
    const t = E.form.t, k = el.dataset.k;
    if (k === 'type') { const n = { ...neuf[v](), type: v, id: t.id, niveau: t.niveau, zone: t.zone }; ['nb', 'larg', 'long', 'ep', 'supp', 'haut', 'prots', 'sous'].forEach(x => { n[x] = t[x]; }); if (v === 'ouvcar' && !n.sous.length) n.sous = neuf.ouvcar().sous; if (v === 'ouvsci') n.sous = []; E.form.t = n; }
    else t[k] = String(t[k]) === v && ['ouvtype', 'cbtype'].includes(k) ? '' : ['diam', 'ep'].includes(k) ? Number(v) : v;
    formulaire();
  },
  prot(v) { E.form.t.prots[v] = !E.form.t.prots[v]; formulaire(); },
  motif(v) { E.form.t.texte = v; formulaire(); },
  pas(v, el) { const t = E.form.t; t.nb = Math.max(1, (parseInt(t.nb, 10) || 0) + Number(v)); formulaire(); },
  sousPlus(v, el) { const t = E.form.t; el.dataset.k === 'coupes' ? t.coupes.push({ nb: 1, long: '', ep: '' }) : t.sous.push({ diam: (t.sous[t.sous.length - 1] || { diam: 200 }).diam, nb: '', ep: '' }); formulaire(); },
  sousOter(v, el) { E.form.t[el.dataset.k].splice(v, 1); formulaire(); },
  ok() {
    const F = E.form, t = F.t, m = manqueTravail(t); if (m) return toast(m);
    const d = doute(t); if (d && !confirm('Valeur inhabituelle :\n' + d + '\n\nC’est bien ça ?')) return;
    t.nb = 'nb' in t ? Math.max(1, parseInt(t.nb, 10) || 1) : undefined; t.zone = (t.zone || '').trim();
    E.niveau = t.niveau; E.zone = t.zone;
    if (F.edit) { change(r => { r.travaux = r.travaux.map(x => x.id === t.id ? t : x); }); fermer(); afficher(); return; }
    change(r => { r.travaux.push(t); }); sauverMaintenant();
    // La fenêtre reste ouverte, prête pour la ligne suivante
    F.nb++; F.t = { ...neuf[t.type](), type: t.type, id: uid(), niveau: t.niveau, zone: t.zone };
    if ('ep' in t) Object.assign(F.t, { ep: t.ep, supp: t.supp, haut: t.haut, prots: { ...t.prots } });
    formulaire(); $('#feuille .m').scrollTop = 0; afficher(); if (navigator.vibrate) navigator.vibrate(15);
  },
  doubler(id) { change(r => { const i = r.travaux.findIndex(x => x.id === id); r.travaux.splice(i + 1, 0, { ...copie(r.travaux[i]), id: uid() }); }); afficher(); toast('Ligne dupliquée'); },
  oter(id) { const av = copie(E.R.travaux), R = E.R; change(r => { r.travaux = r.travaux.filter(x => x.id !== id); }); afficher(); toast('Ligne supprimée', 'Annuler', () => { if (E.R === R) { change(r => { r.travaux = av; }); afficher(); } }); },
  copierNiveau(n) {
    feuille(h`${teteF('Copier ' + n + ' vers…')}<div class="m">${grilleNiveaux('', 'copierOk', n)}</div>`);
  },
  copierOk(v, el) { const n = el.dataset.k; let c = 0; change(r => { r.travaux.filter(t => t.niveau === n && t.type !== 'att' && !(t.type === 'note' && t.genre === 'obs')).forEach(t => { c++; r.travaux.push({ ...copie(t), id: uid(), niveau: v }); }); }); E.niveau = v; fermer(); afficher(); toast(c + ' ligne' + s_(c) + ' copiée' + s_(c) + ' en ' + v); },

  photo() { choisirFichier(true); }, galerie() { choisirFichier(false); },
  oterPhoto(id) { const M = E.M, av = M.photos; M.photos = av.filter(p => p.id !== id); sauverMedia(); afficher(); toast('Photo supprimée', 'Annuler', () => { if (E.M === M) { M.photos = av; sauverMedia(); afficher(); } }); },
  oterCroquis(id) { const M = E.M, av = M.croquis; M.croquis = av.filter(p => p.id !== id); sauverMedia(); afficher(); toast('Croquis supprimé', 'Annuler', () => { if (E.M === M) { M.croquis = av; sauverMedia(); afficher(); } }); },
  croquis(id) { ouvrirCroquis(E.M.croquis.find(k => k.id === id)); },

  // Signature et envoi
  reserves() { change(r => { r.reserves.has = !r.reserves.has; }); afficher(); if (E.R.reserves.has) { const z = $('textarea[data-c=reserves]'); if (z) z.focus(); } },
  absent() { change(r => { r.sig.absent = !r.sig.absent; }); if (E.R.sig.absent && E.M.sig) { E.M.sig = ''; E.R.sig.at = E.R.sig.contenu = ''; sauverMedia(); } afficher(); },
  resp(v) { E.resp = v; memo('resp', v); change(r => { r.resp = v; }); afficher(); },
  envoi(v) { change(r => { r.envoi = v; }); afficher(); },
  signer() { if (!E.R.travaux.length) return toast('Saisissez d’abord les travaux'); if (E.R.reserves.has && !E.R.reserves.texte.trim()) return toast('Écrivez d’abord les réserves'); ouvrirSignature(); },
  // L'iPhone refuse d'ouvrir un PDF préparé trop longtemps après l'appui : un second appui l'ouvre à coup sûr
  async apercu() { try {
    if (E.photosEnCours) return toast('Photo en préparation, un instant');
    const b = await fairePDF(E.R, E.M), n = nomFichier(E.R); if (!navigator.standalone && !/iP(hone|ad|od)/.test(navigator.userAgent)) return voirPDF(b, n);
    E.pdfVu = [b, n]; feuille(h`${teteF('PDF prêt')}<div class="m"><button class="b p large" style="min-height:60px" data-a="ouvrirPdf">Ouvrir le PDF</button></div>`); } catch (e) { toast('PDF impossible : ' + e.message); } },
  ouvrirPdf() { const [b, n] = E.pdfVu; voirPDF(b, n); },
  envoyer(v, el) { if (E.photosEnCours) return toast('Photo en préparation, un instant'); envoyer(el); }, partager() { partagerWA(); }, sansPartage() { finaliser('WhatsApp non partagé'); },

  // Constats déjà faits
  async detail(id) {
    const r = await lire('constats', id), m = await lire('medias', id) || {}; if (!r) return; const c = r.colis || {}; E.det = r; E.detM = m;
    feuille(h`${teteF('Constat ' + numComplet(r))}<div class="m">
      <p style="margin-bottom:10px"><b>${r.addr}</b><br>${r.client} · ${periode(r)}</p>
      ${r.statut !== 'envoye' && h`<div class="info ${r.statut === 'refus' ? 'r' : ''}">${r.statut === 'refus' ? 'Envoi refusé : ' : 'Il partira tout seul. '}${r.erreur || ''}</div>`}
      ${r.nonRecu && h`<div class="info r"><b>Le client n’a pas reçu ce constat</b> : son adresse email est refusée. Corrigez-la puis renvoyez.</div>`}
      ${r.statut === 'envoye' && r.envoyeLe && h`<p style="color:var(--gris);margin-bottom:10px">Envoyé le ${dateFr(jourISO(new Date(r.envoyeLe)))} à ${heureFr(r.envoyeLe)}${r.essai ? ' au responsable seulement (essai)' : c.cc && ' à ' + c.to}</p>`}
      ${(r.statut === 'refus' || r.statut === 'envoye') && m.pdf && h`<label class="c"><span>${r.statut === 'refus' ? 'Corriger l’adresse email' : 'Renvoyer le même PDF à'}</span><input type="email" id="re-email" value="${c.cc ? c.to : r.email}" autocapitalize="off"></label><button class="b p large" style="margin-bottom:10px" data-a="renvoyer">${r.statut === 'refus' ? 'Envoyer' : 'Renvoyer'}</button>`}
      ${r.statut === 'attente' && h`<button class="b p large" style="margin-bottom:10px" data-a="vider">Envoyer maintenant</button>`}
      ${m.pdf && h`<div class="li" style="margin-bottom:10px"><button class="b" data-a="voirPdf">Voir le PDF</button><button class="b" data-a="partagerPdf">Partager</button></div>`}
      ${r.statut === 'attente' && c.cc && h`<button class="b large" style="margin-bottom:10px" data-a="moiMeme">Je l’envoie moi-même au client</button>`}
      ${r.statut === 'envoye' && h`<button class="b n large" style="margin-bottom:10px" data-a="visite">+ Nouvelle visite sur ce chantier</button><button class="b large" style="margin-bottom:10px" data-a="corriger">Corriger ce constat</button>`}
      <button class="lien" style="color:var(--rouge)" data-a="effacer">Supprimer de ce téléphone</button></div>`);
  },
  voirPdf() { voirPDF(E.detM.pdf, E.det.colis ? E.det.colis.filename : 'constat.pdf'); },
  partagerPdf() { partager(E.detM.pdf, E.det.colis ? E.det.colis.filename : 'constat.pdf'); },
  async renvoyer() {
    const e = $('#re-email').value.trim(), r = E.det; if (!emailOk(e)) return toast('Adresse email incorrecte');
    const resp = EQUIPE.find(x => x.id === r.resp) || EQUIPE.find(x => x.nom === (r.colis || {}).responsable) || EQUIPE[0];
    const premier = r.statut === 'refus';
    r.colis = { ...r.colis, to: e, cc: e.toLowerCase() === resp.email ? '' : resp.email, renvoi: premier ? !!r.colis.renvoi : true, note: '' }; if (!premier) r.msgId = uid();
    Object.assign(r, { statut: 'attente', erreur: '', prochain: 0, essais: 0, email: e, nonRecu: false, maj: Date.now() });
    await ecrire('constats', r); E.finiId = r.id; fermer(); await rafraichirListe(); E.vue = 'fini'; afficher(); vider();
  },
  async moiMeme() { // le chef transmet lui-même ; l'archivage et la copie au responsable restent automatiques
    const r = E.det, ok = await partager(E.detM.pdf, r.colis.filename); if (!ok || !confirm('Avez-vous bien envoyé le PDF au client ?')) return;
    const x = await lire('constats', r.id); if (!x || x.statut !== 'attente') return toast('Il était déjà parti par email');
    x.colis = { ...x.colis, emailClient: x.colis.to, to: x.colis.cc, cc: '', envoi: 'Transmis par le chef', note: 'Transmis au client par le chef d’équipe.' }; x.prochain = 0; await ecrire('constats', x); fermer(); await rafraichirListe(); afficher(); vider();
  },
  async visite() {
    const o = E.det, r = constatNeuf(); ['num', 'addr', 'cp', 'ville', 'gps', 'client', 'contact', 'email', 'resp', 'tech'].forEach(k => { r[k] = o[k]; });
    const vs = [...E.liste, ...E.chantiers].filter(x => x.num === o.num).map(x => parseInt(x.visite, 10) || 1); r.visite = String(Math.max(1, ...vs) + 1);
    fermer(); await creer(r); E.etape = 2; afficher(); toast('Visite ' + r.visite + ' prête');
  },
  async corriger() {
    const o = E.det, r = { ...copie(o), id: uid(), msgId: uid(), statut: 'brouillon', corrige: true, maj: Date.now(), sig: { nom: o.sig.nom, at: '', contenu: '', absent: o.sig.absent }, origine: o.msgId }; ['finAuto', 'dateAuto', 'nonRecu', 'colis', 'erreur', 'envoyeLe', 'essais', 'prochain', 'numAuto'].forEach(k => delete r[k]);
    fermer(); await creer(r, { ...E.detM, id: r.id, sig: '', pdf: null }); E.etape = 2; afficher(); toast('Corrigez, puis faites resigner');
  },
  async effacer() {
    const r = E.det, parti = r.statut === 'envoye'; if (!confirm(parti ? 'Supprimer ce constat de ce téléphone ? Il reste archivé au bureau.' : 'Ce constat N’A PAS été envoyé.\nLe supprimer définitivement ?')) return;
    await effacer('constats', r.id); await effacer('medias', r.id); fermer(); await rafraichirListe(); afficher();
  },
  async toutEffacer() { if (!confirm('Effacer de ce téléphone tous les constats déjà envoyés ? Ils restent archivés au bureau.')) return; for (const r of E.liste.filter(x => x.statut === 'envoye')) { await effacer('constats', r.id); await effacer('medias', r.id); } await rafraichirListe(); afficher(); },

  code() { E.vue = 'code'; afficher(); },
  async validerCode(v, el) {
    const c = $('#code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''), z = $('#code-err'); if (c.length < 8) { z.innerHTML = '<div class="info r">Le code a 8 caractères.</div>'; return; }
    el.disabled = true; el.textContent = 'Vérification…';
    const av = E.compte; E.compte = { ...(av || {}), code: c }; const res = await synchro(true);
    if (res.ok) { E.compte = { ...E.compte, nom: res.nom, tech: E.compte.tech || res.nom }; await memo('compte', E.compte); await A.accueil(); toast('Bonjour ' + res.nom); vider(true); }
    else { E.compte = av; el.disabled = false; el.textContent = 'Valider'; z.innerHTML = h`<div class="info r">${res.code === 'ACCES' ? 'Code inconnu. Vérifiez auprès de la direction.' : 'Pas de réponse. Vérifiez le réseau et réessayez.'}</div>`.__h; }
  },
  vider() { fermer(); vider(true); },
  // Une ligne remplie n'est jamais perdue : « Terminé » l'ajoute, sinon on demande
  fermer(v, el) {
    const F = E.form;
    if (F && !F.edit && entame(F.t)) {
      const m = manqueTravail(F.t), fini = el && el.classList.contains('b');
      if (!m && (fini || confirm('Cette ligne n’est pas ajoutée au constat.\nL’ajouter ?'))) { const n = F.nb; A.ok(); if (F.nb === n) return; toast('Ligne ajoutée'); }
      else if (m && !confirm('Ligne incomplète : ' + m.toLowerCase() + '.\nL’abandonner ?')) return;
    } else if (F && F.edit && JSON.stringify(F.t) !== F.avant && !confirm('Abandonner vos changements ?')) return;
    fermer(); if (E.vue === 'constat') afficher();
  },
  // Dessin
  dAnnuler() { E.dessin.traits.pop(); E.dessin.tracer(); }, dEffacer() { const d = E.dessin; d.traits = []; if (d.fond && d.croquis) d.fond = null; d.tracer(); },
  dCouleur(v, el) { E.dessin.couleur = v; document.querySelectorAll('[data-a=dCouleur]').forEach(b => b.classList.toggle('on', b === el)); },
  sigOk() { validerSignature(); }, croOk() { validerCroquis(); },
  async oterBrouillon() { if (!confirm('Supprimer ce brouillon ?')) return; const r = E.R; clearTimeout(minuteur); await effacer('constats', r.id); await effacer('medias', r.id); rendreNumero(r); E.R = null; A.accueil(); }
};
function choisirFichier(camera) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (camera) i.capture = 'environment'; else i.multiple = true;
  i.style.display = 'none'; document.body.appendChild(i); i.onchange = () => { poserPhotos(i.files); i.remove(); }; i.click();
}

document.addEventListener('click', e => {
  if (e.target.id === 'feuille') { if (E.form && !E.form.edit && !E.dessin) A.fermer(); return; }
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const f = A[el.dataset.a]; if (f) Promise.resolve(f(el.dataset.v, el, e)).catch(err => { console.error(err); toast('Erreur : ' + err.message); });
});
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  if (d.f) { poserF(d.f, el.value); majResume(); }
  else if (d.legende) { const p = E.M.photos.find(x => x.id === d.legende); if (p) { p.legende = el.value; clearTimeout(poserPhotos.t); poserPhotos.t = setTimeout(finirLegende, 400); } }
  else if (d.c && E.R) {
    const v = el.value;
    change(r => { if (d.c === 'reserves') r.reserves.texte = v; else r[d.c] = d.c === 'email' ? v.trim() : v; if (d.c === 'addr') r.gps = r.cp = r.ville = ''; });
    if (d.c === 'addr' || d.c === 'client') suggerer(d.c, v);
    if (E.etape === 3 && $('#manques')) $('#manques').innerHTML = rendu(blocManques(manqueConstat(E.R, E.M)));
  }
});
document.addEventListener('change', e => {
  if (e.target.dataset.a2 === 'tech') { const v = e.target.value; E.techAutre = v === '*'; change(r => { r.tech = v === '*' ? '' : v; }); if (v !== '*' && v) { E.compte = { ...(E.compte || {}), tech: v }; memo('compte', E.compte); } afficher(); }
});
// Bouton retour d'Android : ferme la fenêtre, puis revient à l'accueil
history.replaceState(0, ''); history.pushState(1, '');
addEventListener('popstate', () => { if ($('#feuille').className) A.fermer(); else if (E.vue !== 'accueil') A.accueil(); else return history.back(); history.pushState(1, ''); });

// ═══ 6. SIGNATURE ET CROQUIS ════════════════════════════════════
function preparerDessin(cv, d) {
  const cx = cv.getContext('2d');
  d.traits = []; d.couleur = d.couleur || '#1E2D35';
  d.tracer = () => {
    cx.clearRect(0, 0, cv.width, cv.height); if (d.fondBase) d.fondBase(cx, cv); if (d.fond) cx.drawImage(d.fond, 0, 0, cv.width, cv.height);
    cx.lineCap = cx.lineJoin = 'round'; cx.lineWidth = d.epais;
    d.traits.forEach(t => { cx.strokeStyle = cx.fillStyle = t.c; cx.beginPath(); if (t.p.length === 1) { cx.arc(t.p[0][0], t.p[0][1], d.epais / 2, 0, 7); cx.fill(); } else { t.p.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.stroke(); } });
  };
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  let doigt = null;
  cv.onpointerdown = e => { if (doigt !== null) return; doigt = e.pointerId; try { cv.setPointerCapture(doigt); } catch (x) { /* souris simulée */ } d.traits.push({ c: d.couleur, p: [pt(e)] }); d.tracer(); };
  cv.onpointermove = e => { if (e.pointerId !== doigt) return; (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(x => d.traits[d.traits.length - 1].p.push(pt(x))); d.tracer(); };
  cv.onpointerup = cv.onpointercancel = e => { if (e.pointerId === doigt) doigt = null; };
  d.tracer();
}
function ouvrirSignature() {
  const r = E.R, d = E.dessin = { epais: 5 };
  feuille(h`${teteF('Signature du client')}<div class="m" style="display:flex;flex-direction:column">
    <p style="margin-bottom:10px">Constat n° <b>${numComplet(r)}</b>, ${r.addr}.<br><b>${r.reserves.has ? 'Accepté avec réserves :' : 'Accepté sans réserve.'}</b></p>${r.reserves.has && h`<div class="info" style="max-height:22vh;overflow:auto;flex:none">${r.reserves.texte}</div>`}
    <label class="c"><span>Nom du signataire</span><input type="text" id="sig-nom" value="${r.sig.nom || (r.contact || '').replace(/[\d+.()\s-]{6,}.*$/, '').trim()}" autocomplete="off"></label>
    <div class="lib">Signez ici</div><canvas id="cv" style="width:100%;flex:1;min-height:190px"></canvas></div>
    <div class="b0"><button class="b" data-a="dEffacer">Effacer</button><button class="b v" style="flex:1" data-a="sigOk">Valider la signature</button></div>`, true);
  const cv = $('#cv'), b = cv.getBoundingClientRect(); cv.width = Math.round(b.width * 2); cv.height = Math.round(b.height * 2); preparerDessin(cv, d);
}
async function validerSignature() {
  const d = E.dessin, pts = d.traits.flatMap(t => t.p), nom = $('#sig-nom').value.trim();
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // Un point ou un simple effleurement n'est pas une signature
  if (pts.length < 8 || (x1 - x0) + (y1 - y0) < 80) return toast('Il manque la signature');
  if (!nom) { $('#sig-nom').focus(); return toast('Écrivez le nom du signataire'); }
  const m = 14, c = document.createElement('canvas'); c.width = x1 - x0 + 2 * m; c.height = y1 - y0 + 2 * m; c.getContext('2d').drawImage($('#cv'), -x0 + m, -y0 + m);
  E.M.sig = c.toDataURL('image/png'); E.R.sig = { nom, at: new Date().toISOString(), contenu: contenuSigne(E.R), absent: false };
  await sauverMedia(); await sauverMaintenant(); fermer(); afficher();
}
function ouvrirCroquis(k) {
  const d = E.dessin = {
    croquis: k || {}, epais: 6, fondBase(cx, cv) {
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.strokeStyle = '#dde4ea'; cx.lineWidth = 1.5;
      for (let i = 50; i < cv.width; i += 50) { cx.beginPath(); cx.moveTo(i, 0); cx.lineTo(i, cv.height); cx.stroke(); } for (let j = 50; j < cv.height; j += 50) { cx.beginPath(); cx.moveTo(0, j); cx.lineTo(cv.width, j); cx.stroke(); }
    }
  };
  feuille(h`${teteF('Croquis')}<div class="m" style="display:flex;flex-direction:column"><input type="text" id="cro-titre" value="${k ? k.titre : E.niveau + (E.zone ? ' ' + E.zone : '')}" placeholder="Titre" aria-label="Titre" style="margin-bottom:8px">
    <canvas id="cv" width="1000" height="1150" style="width:100%;max-width:calc((100vh - 270px)*.87);margin:0 auto"></canvas></div>
    <div class="b0"><button class="b" data-a="dAnnuler" aria-label="Annuler le dernier trait">↶</button>${[['#1E2D35', 'Noir'], ['#c02626', 'Rouge']].map(([c, n], i) => h`<button class="pu ${i ? '' : 'on'}" data-a="dCouleur" data-v="${c}">${n}</button>`)}<button class="b v" style="flex:1" data-a="croOk">OK</button></div>`, true);
  preparerDessin($('#cv'), d);
  if (k) { const im = new Image(); im.onload = () => { d.fond = im; d.tracer(); }; im.src = k.url; }
}
async function validerCroquis() {
  const d = E.dessin; if (!d.traits.length && !d.fond) return toast('Le croquis est vide');
  const k = { id: d.croquis.id || uid(), titre: $('#cro-titre').value.trim() || 'Croquis', url: $('#cv').toDataURL('image/jpeg', 0.85) }, l = E.M.croquis, i = l.findIndex(x => x.id === k.id);
  if (i < 0) l.push(k); else l[i] = k;
  await sauverMedia(); fermer(); afficher();
}

// ═══ 7. PDF ═════════════════════════════════════════════════════
const nomFichier = r => ('Constat ' + numComplet(r).replace(' / ', ' ') + ' - ' + (r.client || '') + ' - ' + (r.ville || r.addr || '') + (r.corrige ? ' - CORRIGE' : '')).replace(/[\/\\:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 110) + '.pdf';

async function fairePDF(r, M) {
  if (!window.jspdf) throw new Error('module PDF non chargé, rouvrez l’appli');
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }), G = 14, D = 196, BAS = 282, resp = EQUIPE.find(e => e.id === r.resp) || { nom: '' };
  let y = 0;
  // La police du PDF ne connaît que l'alphabet latin : le reste (emojis…) est retiré
  const net = s => String(s == null ? '' : s).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/…/g, '...').replace(/[−–]/g, '-').replace(/\u202f/g, ' ').replace(/[^\n\x20-\x7e\u00a0-\u00ff—]/g, '');
  const police = (t, gras, c) => { doc.setFont('helvetica', gras ? 'bold' : 'normal'); doc.setFontSize(t); doc.setTextColor(...(c || [16, 24, 32])); };
  const GRIS = [86, 100, 111], couper = (s, l) => doc.splitTextToSize(net(s), l), ecr = (s, x, yy, o) => doc.text(Array.isArray(s) ? s : net(s), x, yy, o);
  const trait = (yy, c, e) => { doc.setDrawColor(...(c || [213, 220, 226])); doc.setLineWidth(e || 0.2); doc.line(G, yy, D, yy); };
  const page = () => { doc.addPage(); police(8, false, GRIS); ecr("CHOK'BETON — Constat n° " + numComplet(r), G, 12); trait(14.5); y = 21; };
  const place = hh => { if (y + hh > BAS) { page(); return true; } return false; };
  const titre = t => { place(16); police(10.5, true); ecr(t, G, y); trait(y + 1.8, [245, 196, 0], 0.7); y += 7.5; };

  // En-tête
  doc.setFillColor(245, 196, 0); doc.circle(G + 7, 16, 7, 'F'); doc.setFillColor(30, 45, 53); doc.rect(G + 3.7, 12.3, 6.6, 7.4, 'F');
  doc.setFillColor(255, 255, 255); doc.lines([[4.4, 0], [0, 1.3], [-2.6, 2.9], [2.6, 0], [0, 1.2], [-4.4, 0], [0, -1.3], [2.6, -2.9], [-2.6, 0]], G + 4.8, 13.3, [1, 1], 'F', true);
  police(15, true); ecr("CHOK'BETON", G + 17, 15.5); police(8, false, GRIS); ecr('1 rue Hector Berlioz, 95210 Saint-Gratien', G + 17, 20);
  police(14, true); ecr("CONSTAT D'EXÉCUTION", D, 15, { align: 'right' }); police(11, true, GRIS); ecr('N° ' + numComplet(r), D, 21, { align: 'right' });
  trait(26, [245, 196, 0], 0.9); y = 32;
  if (r.corrige) { police(9.5, true, [192, 38, 38]); ecr('CORRIGÉ — annule et remplace le constat précédent portant ce numéro.', G, y); y += 6; }

  // Informations
  const info = (k, v, x, l) => { police(7.5, false, GRIS); ecr(k, x, y); police(10, true); const t = couper(v || '—', l); ecr(t, x, y + 4.5); return 4.5 + t.length * 4.4; };
  y += info('Chantier', r.addr, G, D - G) + 2.5;
  [[['Client', r.client], ['Responsable du client', r.contact]], [['Travaux effectués', periode(r)], ['Date du constat', dateFr(r.date)]], [["Chef d'équipe", r.tech], ["Responsable CHOK'BETON", resp.nom]]].forEach(p => { y += Math.max(info(p[0][0], p[0][1], G, 86), info(p[1][0], p[1][1], 107, 86)) + 2; });
  y += 4;

  // Travaux : une ligne par prestation, avec unité et quantité comme au devis
  const LQ = D - 26, teteTab = () => { police(7.5, true, GRIS); ecr('DÉSIGNATION', G, y); ecr('QUANTITÉ', LQ, y, { align: 'right' }); ecr('UNITÉ', D, y, { align: 'right' }); trait(y + 1.6); y += 5.4; };
  titre('Travaux réalisés'); teteTab();
  let ou = null;
  const teteNiv = (ici, suite) => { police(10.5, true); const t = couper(ici + (suite ? ' (suite)' : ''), D - G - 3), h = (t.length - 1) * 4.6; doc.setFillColor(238, 241, 244); doc.rect(G, y - 4.1, D - G, 6 + h, 'F'); ecr(t, G + 1.5, y); y += 6.3 + h; };
  toutesLignes(r).forEach(l => {
    const ici = [l.niveau, l.zone].filter(Boolean).join(' — '), x = l.sous ? G + 6 : G + 1.5; police(9.5, false); const des = couper(l.des, LQ - 22 - x), prot = l.prot ? couper(l.prot, LQ - 22 - x) : [];
    // Un texte plus long qu'une page est découpé
    let reste = des;
    if (y + (ici !== ou ? 9 + Math.floor(ici.length / 85) * 4.6 : 0) + Math.min(des.length, 30) * 4.3 + prot.length * 3.8 > BAS) { page(); teteTab(); if (ici === ou) teteNiv(ici, true); }
    if (ici !== ou) { if (ou !== null) y += 1.5; teteNiv(ici); ou = ici; }
    if (l.unite) { police(9.5, true); ecr(fr(l.qte), LQ, y, { align: 'right' }); police(9.5, false); ecr(l.unite, D, y, { align: 'right' }); }
    while (reste.length) { const n = Math.max(1, Math.min(reste.length, Math.floor((BAS - y) / 4.3) + 1)); police(9.5, false, l.sous || l.note ? GRIS : null); ecr(reste.slice(0, n), x, y); y += n * 4.3; reste = reste.slice(n); if (reste.length) { page(); teteNiv(ici, true); } }
    if (prot.length) { police(8, false, GRIS); ecr(prot, x, y - 0.4); y += prot.length * 3.6; }
    trait(y - 2.6); y += 1.6;
  });

  // Totaux
  const T = totaux(r);
  if (T.length) {
    y += 3; place(10 + T.length * 5); titre('Totaux');
    T.forEach(t => { place(6); police(9.5, false); ecr(t[0], G + 1.5, y); ecr(t[1], 118, y, { align: 'right' }); police(9.5, true); ecr(t[2], D, y, { align: 'right' }); trait(y + 1.6); y += 5.4; });
  }

  // Réserves et signature, d'un seul tenant
  const RES = r.reserves.has ? r.reserves.texte.trim() : '', rl = RES ? (police(9.5, false), couper(RES, D - G - 8)) : [];
  y += 3; if (rl.length > 20) place(30); else place(rl.length * 4.4 + (RES ? 14 : 0) + 40);
  if (RES) {
    titre('Réserves du client'); let q = rl.slice();
    while (q.length) { const n = Math.max(1, Math.min(q.length, Math.floor((BAS - y) / 4.4))), z = q.slice(0, n); doc.setFillColor(249, 115, 22); doc.rect(G, y - 4, 1.4, n * 4.4 + 1.5, 'F'); police(9.5, false); ecr(z, G + 5, y); y += n * 4.4; q = q.slice(n); if (q.length) page(); }
    y += 6; place(40);
  }
  titre(r.sig.absent ? 'Constat transmis sans signature du client' : 'Validation du client');
  if (r.sig.absent) { police(9.5, false); ecr("Le client était absent le " + dateFr(r.date) + ". Ce constat n'a pas été signé.", G, y); y += 7; }
  else if (M.sig) {
    police(9.5, true); ecr(RES ? 'Constat accepté SOUS RÉSERVES (voir ci-dessus).' : 'Constat accepté sans réserve.', G, y); const d = new Date(r.sig.at);
    police(9.5, false); ecr(r.sig.nom, G, y + 6); police(8.5, false, GRIS); ecr('Signé le ' + dateFr(jourISO(d)) + ' à ' + heureFr(d), G, y + 10.5);
    const p = doc.getImageProperties(M.sig), k = Math.min(75 / p.width, 24 / p.height); doc.setDrawColor(174, 185, 194); doc.setLineWidth(0.2); doc.rect(D - 82, y - 4, 82, 28); doc.addImage(M.sig, 'PNG', D - 41 - p.width * k / 2, y + 10 - p.height * k / 2, p.width * k, p.height * k); y += 29;
  } else { police(9.5, true, [192, 38, 38]); ecr('NON SIGNÉ — document de travail', G, y); y += 7; }
  police(7.5, false, GRIS); ecr(couper((r.sig.absent ? '' : 'Acceptation du constat en l\'état. ') + 'Protections collectives et vérification de la mise en sécurité de nos travaux à la charge du client.', D - G), G, y);

  // Photos et croquis, sans déformation, 2 par ligne
  let premiere = true;
  const images = (t, l, hMax, lig) => {
    if (!l.length) return; if (premiere) { page(); premiere = false; } else { y += 2; place(hMax + 20); } titre(t); const w = (D - G - 6) / 2;
    for (let i = 0; i < l.length; i += 2) {
      const paire = l.slice(i, i + 2).map(o => { try { const p = doc.getImageProperties(o.url), k = Math.min(w / p.width, hMax / p.height); return { o, w: p.width * k, h: p.height * k }; } catch (e) { return null; } }), hh = Math.max(...paire.map(p => p ? p.h : 0));
      if (y + hh + 9 > BAS) { page(); }
      paire.forEach((p, j) => { if (!p) return; const x = G + j * (w + 6); doc.addImage(p.o.url, 'JPEG', x, y - 3, p.w, p.h); const [a, b] = lig(p.o); police(8.5, true); ecr((couper(a, w)[0] || ''), x, y + hh + 1); police(7, false, GRIS); ecr(b, x, y + hh + 4.4); });
      y += hh + 11;
    }
  };
  images('Croquis', M.croquis, 105, k => [k.titre, '']);
  images('Photos', M.photos, 75, p => [p.legende || '', p.geo && p.geo.at ? dateFr(jourISO(new Date(p.geo.at))) + ' ' + heureFr(p.geo.at) + (p.geo.lat ? '  ·  ' + p.geo.lat.toFixed(5) + ', ' + p.geo.lng.toFixed(5) : '') : '']);

  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); police(7.5, false, GRIS); ecr('Constat n° ' + numComplet(r) + (r.corrige ? ' corrigé' : ''), G, 291); ecr('Page ' + i + ' / ' + n, D, 291, { align: 'right' }); }
  return doc.output('blob');
}
function voirPDF(blob, nom) {
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener';
  // Dans l'appli installée, un nouvel onglet n'est pas toujours possible : le partage ouvre alors le PDF
  if (navigator.standalone) return partager(blob, nom);
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
async function partager(blob, nom, texte) {
  const f = new File([blob], nom, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: nom, ...(texte ? { text: texte } : {}) }); return true; } catch (e) { if (e.name !== 'AbortError') toast('Le téléphone a bloqué l’ouverture : réessayez'); return false; } }
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  toast('PDF téléchargé : joignez-le à votre message'); return true;
}

// ═══ 8. ENVOI ═══════════════════════════════════════════════════
async function envoyer(btn) {
  const m = manqueConstat(E.R, E.M); if (m.length) { afficher(); $('#manques').scrollIntoView({ behavior: 'smooth', block: 'center' }); return toast('Il manque : ' + m[0][0].toLowerCase()); }
  if (btn.disabled) return; btn.disabled = true; btn.textContent = 'Préparation…';
  try {
    await sauverMaintenant();
    const pdf = await fairePDF(E.R, E.M);
    if (pdf.size > 18 * 1048576) throw new Error('trop lourd, supprimez des photos');
    E.M.pdf = pdf;
    if (E.R.envoi === 'whatsapp' && !E.R.sig.absent) {
      feuille(h`${teteF('Envoyer au client')}<div class="m"><p style="margin-bottom:12px">Le PDF est prêt. Choisissez <b>WhatsApp</b>, puis le contact.</p><button class="b v large" style="min-height:60px" data-a="partager">Partager sur WhatsApp</button><button class="lien" style="margin-top:12px;width:100%" data-a="sansPartage">Archiver sans envoyer au client</button></div>`);
      btn.disabled = false; btn.textContent = 'Partager sur WhatsApp';
    } else await finaliser('Email');
  } catch (e) { btn.disabled = false; btn.textContent = 'Envoyer le constat'; toast('PDF impossible : ' + e.message); }
}
async function partagerWA() {
  const ok = await partager(E.M.pdf, nomFichier(E.R), 'Bonjour, voici le constat CHOK’BETON n° ' + numComplet(E.R) + '.');
  if (ok) finaliser('WhatsApp'); else toast('Partage annulé : le client n’a rien reçu');
}

// À partir d'ici le constat est figé : c'est CE PDF et CES chiffres qui partent, et qui seront renvoyés
async function finaliser(mode) {
  if (!E.R || E.R.statut !== 'brouillon') return;
  const r = E.R, M = E.M, resp = EQUIPE.find(e => e.id === r.resp), direct = mode === 'Email' && !r.sig.absent;
  const auClient = direct && r.email.toLowerCase() !== resp.email;
  r.colis = {
    to: auClient ? r.email : resp.email, cc: auClient ? resp.email : '', emailClient: r.sig.absent ? '' : r.email, num: numComplet(r), date: r.date, debut: r.debut, fin: r.fin, addr: r.addr, client: r.client, contact: r.contact, tech: r.tech, responsable: resp.nom,
    envoi: r.sig.absent ? 'Client absent' : mode, corrige: r.corrige, origine: r.origine || '', reserves: r.reserves.has ? r.reserves.texte.trim() : '', photos: M.photos.length, filename: nomFichier(r),
    signature: r.sig.absent ? 'Client absent' : r.sig.nom + ' le ' + dateFr(jourISO(new Date(r.sig.at))) + ' à ' + heureFr(r.sig.at),
    note: mode === 'WhatsApp' ? 'Partagé au client par WhatsApp.' : mode === 'WhatsApp non partagé' ? 'ATTENTION : le client n’a PAS reçu ce constat.' : r.sig.absent ? 'Client absent : constat non signé, non envoyé au client.' : '',
    lignes: toutesLignes(r), metres: metres(r)
  };
  Object.assign(r, { statut: 'attente', essais: 0, prochain: 0, erreur: '', maj: Date.now() }); clearTimeout(minuteur);
  try { await ecrire('medias', { ...M }); await ecrire('constats', copie(r)); } catch (e) { r.statut = 'brouillon'; alerteStock(e); return; }
  if (r.tech) { E.compte = { ...(E.compte || {}), tech: r.tech }; memo('compte', E.compte); }
  memoChantier(r); E.finiId = r.id; E.R = E.M = null; fermer(); await rafraichirListe(); E.vue = 'fini'; afficher(); vider();
}

async function appel(corps) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 150000);
  try { const x = await fetch(SERVEUR, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...corps, code: E.compte && E.compte.code }), signal: stop.signal }); return await x.json(); } finally { clearTimeout(t); }
}
const enBase64 = b => new Promise((ok, ko) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = () => ko(f.error); f.readAsDataURL(b); });

/* Vide la file. Un seul passage à la fois. Un constat refusé n'arrête pas les
   autres ; sans réseau, on attend et on espace les essais. */
async function vider(force) {
  if (E.envoiEnCours) return; if (!peutEnvoyer()) { if (force) A.code(); return; }
  if (!navigator.onLine) { if (force) toast('Pas de réseau pour le moment'); return; }
  E.envoiEnCours = true;
  const passage = async () => {
    const l = (await lireTout('constats')).filter(r => r.statut === 'attente' && (force || !r.prochain || r.prochain <= Date.now())).sort((a, b) => a.maj - b.maj); if (l.length) maj();
    for (const { id } of l) {
      const r = await lire('constats', id), m = await lire('medias', id); if (!r || r.statut !== 'attente') continue; let res = null;
      try { if (!m || !m.pdf) throw new Error('PDF introuvable'); res = await appel({ action: 'constat', msgId: r.msgId, pdf: await enBase64(m.pdf), ...r.colis }); } catch (e) { res = { code: 'RESEAU', error: e.name === 'AbortError' ? 'réseau trop lent' : 'pas de réponse du serveur' }; }
      const x = await lire('constats', id); if (!x) continue; // supprimé pendant l'envoi
      if (res.success === true) Object.assign(x, { statut: 'envoye', envoyeLe: Date.now(), erreur: '', essai: essai() && !!r.colis.cc });
      else if (res.code === 'DEST' || res.code === 'REFUS') Object.assign(x, { statut: 'refus', erreur: res.error });
      else { x.essais = (x.essais || 0) + 1; x.erreur = { ACCES: 'Votre code n’est plus reconnu.', QUOTA: 'Limite d’emails du jour atteinte : il partira demain.', RESEAU: 'Dernier essai : ' + res.error + '.' }[res.code] || 'Dernier essai : ' + (res.error || 'erreur du serveur') + '.'; x.prochain = Date.now() + (res.code === 'QUOTA' ? 60 : Math.min(30, 2 ** x.essais)) * 60000; }
      await ecrire('constats', x); await rafraichirListe();
      if (res.code === 'ACCES') { E.compte = { ...(E.compte || {}), code: '' }; memo('compte', E.compte); toast('Code refusé : demandez-le à la direction'); break; }
      if (res.code === 'RESEAU' || res.code === 'QUOTA') break;
    }
  };
  const maj = () => { if ((E.vue === 'accueil' || E.vue === 'fini') && !$('#feuille').className) afficher(); };
  // Deux onglets ouverts ne doivent pas envoyer en même temps
  try { await (navigator.locks ? navigator.locks.request('envoi', { ifAvailable: true }, v => v ? passage() : null) : passage()); } catch (e) { console.error(e); } finally { E.envoiEnCours = false; await rafraichirListe().catch(() => {}); maj(); }
}

// Personnel, numéros d'avance et chantiers récents, en un seul appel
let synchroEnCours = false;
// Emails revenus « adresse introuvable » : le constat est signalé sur le téléphone du chef
async function noterRetours(l) {
  let n = 0;
  for (const x of l || []) for (const r of E.liste.filter(r => r.statut === 'envoye' && !r.nonRecu && r.colis && r.colis.cc && r.colis.num === x.num && x.t > r.envoyeLe)) { r.nonRecu = true; await ecrire('constats', r); n++; }
  if (n && E.vue === 'accueil' && !$('#feuille').className) afficher();
}
// Noms et numéro arrivés pendant que l'étape 1 est ouverte : on complète sans rien déplacer sous le doigt
function rafraichirChantier() {
  if (E.vue !== 'constat' || E.etape !== 1 || $('#feuille').className) return;
  const a = document.activeElement || document.body, s = $('header .t small'), n = $('[data-c=num]'); if (s) s.textContent = 'N° ' + numComplet(E.R); if (n && n !== a) n.value = E.R.num;
  if (a.tagName !== 'SELECT' && a.dataset.c !== 'tech') { const v = $('[data-a2=tech]'); if (v && v.options.length <= 2) { E.chefs.forEach(c => v.add(new Option(c, c, false, c === E.R.tech), v.options[v.options.length - 1])); if (!E.R.tech) v.value = ''; } }
}
async function synchro(strict) {
  if (synchroEnCours && !strict || !peutEnvoyer() || !navigator.onLine) return { code: 'RESEAU' };
  synchroEnCours = true;
  try {
    const mois = jourISO().slice(2, 4) + jourISO().slice(5, 7), bons = E.numeros.filter(n => String(n).startsWith(mois));
    const d = await appel({ action: 'sync', besoin: Math.max(0, NB_NUMEROS - bons.length) });
    if (!d.ok) return d;
    E.chefs = d.chefs || []; E.partages = d.chantiers || [];
    if (d.nums && d.nums.length) { E.numeros = [...E.numeros.filter(n => String(n).startsWith(mois)), ...d.nums.map(String)]; memo('numeros', E.numeros); }
    memo('chefs', E.chefs); memo('partages', E.partages);
    await noterRetours(d.retours); numeroDefinitif(); rafraichirChantier(); return d;
  } catch (e) { return { code: 'RESEAU' }; } finally { synchroEnCours = false; }
}

// ═══ DÉMARRAGE ══════════════════════════════════════════════════
(async () => {
  base = await ouvrirBase();
  for (const k of ['compte', 'chefs', 'numeros', 'chantiers', 'partages', 'resp']) { const v = await lire('kv', k).catch(() => null); if (v) E[k] = v; }
  await reprendreAncien().catch(console.error);
  await rafraichirListe(); afficher(); E.pret = true;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  synchro(); vider();
  addEventListener('online', () => { E.enLigne = true; if (E.vue === 'accueil') afficher(); synchro(); vider(true); });
  addEventListener('offline', () => { E.enLigne = false; if (E.vue === 'accueil') afficher(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { finirLegende(); sauverMaintenant(); } else vider(); });
  addEventListener('pagehide', () => { finirLegende(); sauverMaintenant(); });
  setInterval(() => vider(), 60000);
  if ('serviceWorker' in navigator) {
    // Nouvelle version prête : on recharge, mais jamais au milieu d'un constat
    const deja = !!navigator.serviceWorker.controller; let fait = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (deja && !fait && E.vue === 'accueil' && !E.envoiEnCours) { fait = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  }
})();
