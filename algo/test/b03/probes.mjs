// Sondas de sobrecorrección (MedBot, revisión NeuroAlgo b03). Patches sobre BASE (variante conf) salvo que se diga.
const LR = (R, L) => ({ R, L });
const ALLG = ['shoulder_abduction','elbow_flexion','elbow_extension','wrist_extension','finger_flexion','finger_abduction','hip_flexion','knee_extension','knee_flexion','ankle_dorsiflexion','ankle_plantarflexion'];
const PROX = ['shoulder_abduction','elbow_flexion','hip_flexion','knee_extension'];
const set = (gs, side, v, other='5') => Object.fromEntries(gs.map((k)=>[k, side==='both'?{R:v,L:v}:side==='R'?{R:v,L:other}:{L:v,R:other}]));
const dtrAll = (v) => ({ biceps: LR(v,v), triceps: LR(v,v), brachioradialis: LR(v,v), patellar: LR(v,v), achilles: LR(v,v) });
const faceBoth = { forehead: LR('weak','weak'), eye_closure: LR('weak','weak'), lower_face: LR('weak','weak') };
export const PROBES = [
  { id:'PR01_SGB_AMAN_diplejia_facial', want:'Polirradiculoneuropatía (SGB/AMAN); NO enclaustramiento, NO miopatía, NO LEMS',
    patch:{ motor:{ groups:set(ALLG,'both','3') }, reflexes:{ deep_tendon:dtrAll('0') }, cranial_nerves:{ VII: faceBoth } } },
  { id:'PR02_SGB_AMAN_sin_cara', want:'Polirradiculoneuropatía motora (AMAN); LEMS como diferencial secundario, no top-1 confiado',
    patch:{ motor:{ groups:set(ALLG,'both','3') }, reflexes:{ deep_tendon:dtrAll('0') } } },
  { id:'PR03_SGB_AMAN_proximal', want:'SGB (AMAN) vs LEMS: incierto aceptable; no LEMS ≥0.5',
    patch:{ motor:{ groups:{ ...set(PROX,'both','3') } }, reflexes:{ deep_tendon:dtrAll('0') } } },
  { id:'PR04_MG_generalizada_facial_sin_fatig', want:'Unión neuromuscular (MG) o miopatía como diferencial; reflejos normales',
    patch:{ cranial_nerves:{ eyelids:{ ptosis: LR('partial','partial') }, VII:{ eye_closure: LR('weak','weak') }, eom:{ diplopia:'binocular_horizontal' } }, motor:{ groups:{ ...set(PROX,'both','4') } } } },
  { id:'PR05_FSHD_facial_proximal', want:'Miopatía (facial + escapular/proximal); etiqueta NO debe decir «distal»',
    patch:{ cranial_nerves:{ VII:{ eye_closure: LR('weak','weak'), lower_face: LR('weak','weak') } }, motor:{ groups:{ ...set(['shoulder_abduction','elbow_flexion','elbow_extension'],'both','4') } } } },
  { id:'PR06_C7_y_L5_mismo_lado_R', want:'Dos raíces (C7 D + L5 D, multifocal) o al menos raíces en el diferencial; NO vía corticoespinal confiada',
    patch:{ motor:{ groups:{ elbow_extension: LR('4','5'), wrist_extension: LR('4','5'), ankle_dorsiflexion: LR('4','5') } }, reflexes:{ deep_tendon:{ triceps: LR('1+','2+') } },
      sensory:{ overall:{ pain_temp:'abnormal', light_touch:'abnormal', vibration:'normal', proprioception:'normal' }, regions:{ pain_temp:{ C7:{R:'hypo',L:'normal'}, L5:{R:'hypo',L:'normal'} }, light_touch:{ C7:{R:'hypo',L:'normal'}, L5:{R:'hypo',L:'normal'} } } } } },
  { id:'PR07_cerebelo_R_paresia_leve_sin_piramidal', want:'Hemisferio cerebeloso D (paresia 4/5 no anula la ataxia)',
    patch:{ coordination:{ finger_nose: LR('dysmetria','normal'), heel_shin: LR('ataxic','normal'), rapid_alternating: LR('dysdiadochokinesia','normal') }, gait:{ pattern:'cerebellar_ataxic' }, motor:{ groups:{ elbow_extension: LR('4','5'), hip_flexion: LR('4','5') } } } },
  { id:'PR08_lacunar_motor_L_con_atrofia_lingual_previa_L', want:'Hemiparesia motora pura izq. (cápsula D) o bulbar; reportar qué sale',
    patch:{ motor:{ groups:{ ...set(ALLG,'L','3') } }, reflexes:{ deep_tendon:{ biceps: LR('2+','3+'), triceps: LR('2+','3+'), patellar: LR('2+','3+'), achilles: LR('2+','3+') }, plantar:{ R:{response:'flexor'}, L:{response:'extensor'} } },
      cranial_nerves:{ VII:{ lower_face: LR('normal','weak') }, XII:{ atrophy: LR('absent','present') } } } },
  { id:'PR09_negligencia_izq_mirada_hacia_izq', want:'Parietal inferior D (desviación «equivocada» = soft, no descarte duro) o incierto',
    patch:{ mental_status:{ neglect:{ side:'L' } }, cranial_nerves:{ eom:{ gaze_deviation:'L' } } } },
  { id:'PR10_negligencia_izq_tipica', want:'Parietal inferior D (mirada hacia D)',
    patch:{ mental_status:{ neglect:{ side:'L' } }, cranial_nerves:{ eom:{ gaze_deviation:'R' } } } },
  { id:'PR11_C8_R_sin_APB_min', variant:'min', want:'Raíz C8 D (o diferencial C8/cubital); no cubital confiado',
    patch:{ motor:{ groups:{ finger_abduction: LR('4','5'), finger_flexion_ulnar: LR('4','5') } }, sensory:{ regions:{ pain_temp:{ C8:{R:'hypo',L:'normal'} } } } } },
  { id:'PR12_hemiparesia_D_flacida_con_hipoestesia', want:'Vía sensitivomotora central izq.; NO raíces',
    patch:{ motor:{ groups:{ ...set(ALLG,'R','2') } }, reflexes:{ deep_tendon:{ biceps: LR('1+','2+'), triceps: LR('1+','2+'), patellar: LR('1+','2+'), achilles: LR('1+','2+') } },
      sensory:{ overall:{ pain_temp:'abnormal', light_touch:'abnormal', vibration:'normal', proprioception:'normal' }, patterns:{ hemibody:{ side:'R', modalities:['pain_temp','light_touch'], value:'hypo', includes_face:true } } } } },
  { id:'PR13_tetraparesia_piramidal_diplejia_facial_alerta', want:'Enclaustramiento (protuberancia ventral bilateral) — control positivo',
    patch:{ motor:{ groups:set(ALLG,'both','0') }, reflexes:{ deep_tendon:dtrAll('4+'), plantar:{ R:{response:'extensor'}, L:{response:'extensor'} } }, cranial_nerves:{ VII:{ lower_face: LR('weak','weak') }, eom:{ horizontal_gaze_palsy:'bilateral' } } } },
];
// ---- 0.8.0 (10 reglas nuevas)
const hornerR = { pupils:{ size: LR('miotic','normal'), light_reaction: LR('brisk','brisk'), anisocoria_greater_in:'dark' }, eyelids:{ ptosis: LR('partial','none') } };
PROBES.push(
  { id:'PR14_Horner_R_Pancoast_C8T1', want:'Preganglionar / C8–T1 / tronco inferior derecho; NO bulbo como lesión',
    patch:{ cranial_nerves: hornerR, motor:{ groups:{ finger_abduction: LR('3','5'), thumb_abduction: LR('4','5'), finger_flexion: LR('4','5') } },
      sensory:{ overall:{ pain_temp:'abnormal', light_touch:'abnormal', vibration:'normal', proprioception:'normal' }, regions:{ pain_temp:{ C8:{R:'hypo',L:'normal'}, T1:{R:'hypo',L:'normal'} }, light_touch:{ C8:{R:'hypo',L:'normal'}, T1:{R:'hypo',L:'normal'} } } } } },
  { id:'PR15_Horner_R_Wallenberg', want:'Bulbo lateral derecho (BS-031) por encima de AUT-001',
    patch:{ cranial_nerves:{ ...hornerR, V:{ sensation:{ pain_temp:{ V1: LR('hypo','normal'), V2: LR('hypo','normal'), V3: LR('hypo','normal') } } }, IX_X:{ palate_elevation: LR('weak','normal'), dysphagia:'present' } },
      coordination:{ finger_nose: LR('dysmetria','normal'), heel_shin: LR('ataxic','normal') },
      sensory:{ overall:{ pain_temp:'abnormal', light_touch:'normal', vibration:'normal', proprioception:'normal' }, patterns:{ crossed:{ side:'L', modalities:['pain_temp'], value:'hypo' } } } } },
  { id:'PR16_C5_raiz_R_serrato_debil', want:'Raíz C5 derecha (serrato débil = proximal al tronco); tronco superior solo en el diferencial',
    patch:{ motor:{ groups:{ shoulder_abduction: LR('3','5'), shoulder_external_rotation: LR('3','5'), elbow_flexion: LR('4','5'), scapular_protraction: LR('4','5') } }, reflexes:{ deep_tendon:{ biceps: LR('1+','2+') } },
      sensory:{ overall:{ light_touch:'abnormal' }, regions:{ light_touch:{ C5: LR('hypo','normal') } } } } },
  { id:'PR17_C5_raiz_R_serrato_no_explorado_min', variant:'min', want:'Raíz C5 o tronco superior (incierto); sin serrato no debe ganar el tronco con ≥0.5',
    patch:{ motor:{ groups:{ shoulder_abduction: LR('3','5'), shoulder_external_rotation: LR('3','5'), elbow_flexion: LR('4','5') } }, reflexes:{ deep_tendon:{ biceps: LR('1+','2+') } } } },
  { id:'PR18_L4_raiz_L_aductores_debiles', want:'Raíz L3–L4 izquierda; NO femoral',
    patch:{ motor:{ groups:{ knee_extension: LR('5','4'), hip_adduction: LR('5','4'), ankle_inversion: LR('5','4') } }, reflexes:{ deep_tendon:{ patellar: LR('2+','1+') } },
      sensory:{ overall:{ light_touch:'abnormal' }, regions:{ light_touch:{ L4: LR('normal','hypo') } } } } },
  { id:'PR19_escapula_alada_trapecio_XI_R', want:'XI (accesorio) derecho; NO torácico largo',
    patch:{ motor:{ scapular_winging: LR('present','absent') }, cranial_nerves:{ XI:{ trapezius: LR('3','5'), scm: LR('5','5') } } } },
  { id:'PR20_upbeat_supraversion_sin_DLC', want:'Incierto (upbeat no es Parinaud por sí solo)',
    patch:{ cranial_nerves:{ eom:{ vertical_gaze_palsy:'upgaze', nystagmus:{ present:'present', type:'vertical_upbeat' } } } } },
  { id:'PR21_repeticion_alterada_fluencia_no_explorada_min', variant:'min', want:'Afasia de conducción posible (incierto razonable)',
    patch:{ mental_status:{ language:{ repetition:'impaired', comprehension:'intact' } } } },
  { id:'PR22_mediano_sensitivo_C6', want:'Raíz C6 (dermatoma C6 alterado); NO túnel carpiano',
    patch:{ motor:{ groups:{ elbow_flexion: LR('4','5'), wrist_extension: LR('4','5') } }, reflexes:{ deep_tendon:{ biceps: LR('1+','2+'), brachioradialis: LR('1+','2+') } },
      sensory:{ overall:{ light_touch:'abnormal' }, regions:{ light_touch:{ C6: LR('hypo','normal'), 'n.median': LR('hypo','normal') } } } } },
);
