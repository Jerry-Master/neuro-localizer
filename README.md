[![Logo de neurospot](docs/brand/neurospot-logo.svg)](https://neurospot.es/)

# Aprende a localizar una lesión a partir de los signos

Tienes una lista de hallazgos y cuesta ver cómo encajan. ¿Apuntan a la misma región? ¿Qué explorarías después para distinguir dos localizaciones? Con neurospot puedes poner a prueba tu hipótesis, ver qué hallazgos la apoyan o la contradicen y situarla en un atlas 3D.

**[Empieza con el caso guiado](#un-caso-para-empezar)** · [Arranque local](#ejecución-local)

> **Prototipo alfa para aprendizaje y revisión de reglas. No apto para uso clínico.** La validación clínica está pendiente.

## Un caso para empezar

Abre neurospot y pulsa **Tutorial**. El caso empieza con cuatro hallazgos: fuerza 2/5 al flexionar el codo derecho, afasia de Broca, Babinski derecho y hemianopsia homónima derecha. Antes de pulsar **Localizar**, elige el hallazgo que más pesa en tu hipótesis.

1. **Del dictado a la exploración.** El tutorial simula el dictado. Ves cómo las frases se convierten en campos de la exploración y puedes revisarlos antes de confirmarlos.
2. **De los signos al atlas.** Compara las localizaciones que propone el motor y abre **Cómo se ha llegado** para ver qué hallazgos favorecen cada alternativa. En el atlas puedes girar el modelo y cambiar el plano de corte para ubicar las estructuras resaltadas.
3. **De una visita a la siguiente.** Una semana después, la fuerza del codo pasa de 2/5 a 4/5 y aparece un reflejo bicipital más vivo. En **Evolución** puedes comparar ambas exploraciones y volver a mirar el resultado con esos cambios a la vista.

**Si es tu primera vez**, sigue el tutorial de principio a fin. **Si vienes a repasar**, cambia un hallazgo y vuelve a localizar para ver si cambia la hipótesis o qué convendría explorar después. **Si vienes a revisar una regla**, abre su [evidencia y sus pruebas](#fuentes-de-las-reglas-y-los-casos).

## Fuentes de las reglas y los casos

Puedes revisar qué parte de una regla respalda cada referencia y en qué página o apartado. Las fichas registran también los respaldos parciales. Las pruebas automatizadas comparan las salidas del motor con los resultados esperados en casos de referencia para detectar regresiones. [Fichas de evidencia](evidence/) · [Bibliografía completa](#bibliografía) · [Pruebas del motor](algo/README.md)

La página de revisión (`/revision.html` en la app local) permite inspeccionar los árboles de decisión, probar reglas con casos y exportar los veredictos en JSON o CSV. [Estado de la revisión clínica](docs/medical-review.md)

## Fuentes del atlas 3D

Ver una hipótesis en el atlas ayuda a ubicarla respecto a las estructuras vecinas. El visor combina geometría de atlas publicados con esquemas de neurospot para representar vías como la radiación óptica y estructuras como raíces y plexos.

- **Vasos y territorios.** Las mallas de **[BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html)** representan arterias, núcleos profundos y partes de la vía óptica. El **[Digital 3D Brain MRI Arterial Territories Atlas](https://github.com/Chin-Fu-Liu/Arterial_Atlas)** de Liu y colaboradores delimita las regiones que irrigan las arterias cerebrales.
- **Tronco encefálico.** Las mallas del **[Open Neuroanatomy Atlas](https://openneuroatlas.net/brainstem/)**, derivadas de Z-Anatomy, sitúan el tronco y los pares craneales. El **[Harvard Ascending Arousal Network Atlas](https://datadryad.org/dataset/doi:10.5061/dryad.zw3r228d2)** sirve de referencia para la sustancia gris periacueductal y la formación reticular.
- **Campo ocular frontal.** El esquema se sitúa con las coordenadas publicadas por **[Bedini y colaboradores](https://pmc.ncbi.nlm.nih.gov/articles/PMC10147761/)**.

## Ejecución local

Desde la raíz del repositorio, con Node.js 22:

```bash
npm ci --prefix viewer3d
npm ci --prefix algo
npm ci --prefix ui
npm run dev --prefix ui
```

Abre `http://127.0.0.1:5173/` y pulsa **Tutorial**. [Arquitectura](ARCHITECTURE.md) · [Procesamiento de mallas](docs/viewer3d-pipeline.md) · [Pruebas de navegador](ui/e2e/README.md) · [Backlog](docs/backlog/README.md)

## Bibliografía

Referencias citadas en las fichas de neurospot. El catálogo registra los identificadores bibliográficos y señala cuándo se consultó solo el resumen o el título. [Catálogo de fuentes](evidence/sources.json)

### Manuales y atlas de referencia

- Blumenfeld H. *Neuroanatomy through Clinical Cases*. 3.ª ed., Sinauer Associates / Oxford University Press, 2021.
- Brazis PW, Masdeu JC, Biller J. *Localization in Clinical Neurology*. 8.ª ed., Wolters Kluwer, 2022.
- ten Donkelaar HJ. *Clinical Neuroanatomy: Brain Circuitry and Its Disorders*. 2.ª ed., Springer, 2020.
- Haines DE. *Neuroanatomía clínica. Texto y atlas*. 9.ª ed. (trad. española), Wolters Kluwer, 2015.
- Purves D, Augustine GJ, Groh JM, Huettel SA, LaMantia AS, White LE (eds.). *Neuroscience*. 7.ª ed., Oxford University Press, 2024.
- Waxman SG. *Neuroanatomía clínica*. 26.ª ed. (trad. española), McGraw-Hill, 2011.

### Guías y consensos

- Baugh RF, Basura GJ, Ishii LE, et al.. *Clinical practice guideline: Bell's palsy*. Otolaryngol Head Neck Surg 149:S1-27, 2013.
- Dyck PJ, Albers JW, Andersen H, et al.. *Diabetic polyneuropathies: update on research definition, diagnostic criteria and estimation of severity*. Diabetes Metab Res Rev 27:620-8, 2011.
- England JD, Gronseth GS, Franklin G, et al.. *Distal symmetric polyneuropathy: a definition for clinical research: report of the American Academy of Neurology, the American Association of Electrodiagnostic Medicine, and the American Academy of Physical Medicine and Rehabilitation*. Neurology 64:199-207, 2005.
- Lundberg IE, Tjärnlund A, Bottai M, et al.. *2017 European League Against Rheumatism/American College of Rheumatology classification criteria for adult and juvenile idiopathic inflammatory myopathies and their major subgroups*. Ann Rheum Dis 76:1955-1964, 2017.
- Mollan SP, Davies B, Silver NC, et al.. *Idiopathic intracranial hypertension: consensus guidelines on management*. J Neurol Neurosurg Psychiatry 89:1088-1100, 2018.
- Van den Bergh PYK, van Doorn PA, Hadden RDM, et al.. *European Academy of Neurology/Peripheral Nerve Society guideline on diagnosis and treatment of chronic inflammatory demyelinating polyradiculoneuropathy: Report of a joint Task Force-Second revision*. Eur J Neurol 28:3556-3583, 2021.

### Revisiones y capítulos de referencia

- Arbique D, Cheek D, Welliver M, et al.. *Management of neurogenic orthostatic hypotension*. J Am Med Dir Assoc 15:234-9, 2014.
- Chalk C, Namiranian D. *Meralgia paresthetica*. Handb Clin Neurol 201:195-201, 2024.
- Didesch JT, Tang P. *Anatomy, Etiology, and Management of Scapular Winging*. J Hand Surg Am 44:321-330, 2019.
- Ditunno JF, Little JW, Tessler A, et al.. *Spinal shock revisited: a four-phase model*. Spinal Cord 42:383-95, 2004.
- Dyck PJ, Thaisetthawatkul P. *Lumbosacral plexopathy*. Continuum (Minneap Minn) 20:1343-58, 2014.
- Engel-Haber E, Snider B, Kirshblum S. *Central cord syndrome definitions, variations and limitations*. Spinal Cord 61:579-586, 2023.
- Gilhus NE, Verschuuren JJ. *Myasthenia gravis: subgroup classification and therapeutic strategies*. Lancet Neurol 14:1023-36, 2015.
- Gottlieb M, Peksa GD, Carlson JN. *Head impulse, nystagmus, and test of skew examination for diagnosing central causes of acute vestibular syndrome*. Cochrane Database Syst Rev 11:CD015089, 2023.
- Jiang Z, Davies B, Zipser C, et al.. *The value of Clinical signs in the diagnosis of Degenerative Cervical Myelopathy - A Systematic review and Meta-analysis*. Global Spine J 14:1369-1394, 2024.
- Keane JR. *Internuclear ophthalmoplegia: unusual causes in 114 of 410 patients*. Arch Neurol 62:714-7, 2005.
- Kim SH, Kim HJ, Kim JS. *Isolated vestibular syndromes due to brainstem and cerebellar lesions*. J Neurol 264:63-69, 2017.
- Krishnan KR, Sneag DB, Feinberg JH, et al.. *Anterior Interosseous Nerve Syndrome Reconsidered: A Critical Analysis Review*. JBJS Rev 8:e2000011, 2020.
- Landau ME, Campbell WW. *Clinical features and electrodiagnosis of ulnar neuropathies*. Phys Med Rehabil Clin N Am 24:49-66, 2013.
- Lee MS, Marsden CD. *Movement disorders following lesions of the thalamus or subthalamic region*. Mov Disord 9:493-507, 1994.
- Lemos J, Strupp M. *Central positional nystagmus: an update*. J Neurol 269:1851-1860, 2022.
- Leonhard SE, Mandarakas MR, Gondim FAA, et al.. *Diagnosis and management of Guillain-Barré syndrome in ten steps*. Nat Rev Neurol 15:671-683, 2019.
- Lin LH, Lin TY, Chang KV, et al.. *Diagnostic Performance of Spurling's Test for the Assessment Subacute and Chronic Cervical Radiculopathy: A Systematic Review and Meta-analysis*. Am J Phys Med Rehabil 104:717-723, 2025.
- Marsden P, Sharma AA, Rotella JA. *Review article: Clinical manifestations and outcomes of chronic nitrous oxide misuse: A systematic review*. Emerg Med Australas 34:492-503, 2022.
- Masakado Y, Kawakami M, Suzuki K, et al.. *Clinical neurophysiology in the diagnosis of peroneal nerve palsy*. Keio J Med 57:84-9, 2008.
- Nadeau SE, Crosson B. *Subcortical aphasia*. Brain Lang 58:355-402; discussion 418-23, 1997.
- Nee RJ, Boyd BS, Sierra-Silvestre E, Coppieters MW. *Diagnostic accuracy of the straight leg raise test for lumbosacral radicular pain: a systematic review with meta-analysis*. Musculoskelet Sci Pract 86:103666, 2026.
- Petersen SE, Posner MI. *The attention system of the human brain: 20 years after*. Annu Rev Neurosci 35:73-89, 2012.
- Pouw MH, van Middendorp JJ, van Kampen A, et al.. *Diagnostic criteria of traumatic central cord syndrome. Part 1: a systematic review of clinical descriptors and scores*. Spinal Cord 48:652-6, 2010.
- Rasing NB, van de Geest-Buit WA, Chan OYA, et al.. *Treatment Approaches for Altered Facial Expression: A Systematic Review in Facioscapulohumeral Muscular Dystrophy and Other Neurological Diseases*. J Neuromuscul Dis 11:535-565, 2024.
- Rodner CM, Tinsley BA, O'Malley MP. *Pronator syndrome and anterior interosseous nerve syndrome*. J Am Acad Orthop Surg 21:268-75, 2013.
- Rusconi E, Pinel P, Dehaene S, et al.. *The enigma of Gerstmann's syndrome revisited: a telling tale of the vicissitudes of neuropsychology*. Brain 133:320-32, 2010.
- Saber B, Agrawal DK. *Foot Drop: An Anatomical, Clinical, and Electrodiagnostic Approach to Localization*. J Spine Res Surg 8:50-55, 2026.
- Sakakibara R. *Lower urinary tract dysfunction in patients with brain lesions*. Handb Clin Neurol 130:269-87, 2015.
- Scholz C, Hohenhaus M, Pedro MT, et al.. *Meralgia Paresthetica: Relevance, Diagnosis, and Treatment*. Dtsch Arztebl Int 120:655-661, 2023.
- Shah VP, Oliveira J E Silva L, Farah W, et al.. *Diagnostic accuracy of the physical examination in emergency department patients with acute vertigo or dizziness: A systematic review and meta-analysis for GRACE-3*. Acad Emerg Med 30:552-578, 2023.
- Sunnerhagen KS, Opheim A, Alt Murphy M. *Onset, time course and prediction of spasticity after stroke or traumatic brain injury*. Ann Phys Rehabil Med 62:431-434, 2019.
- Burton MR, De Jesus O, Mesfin FB. *Conus and Cauda Equina Tumors*. StatPearls Publishing (NCBI Bookshelf), 2023.
- Margetis K, Munakomi S, Gillis CC. *Central Cord Syndrome*. StatPearls Publishing (NCBI Bookshelf), 2026.
- Margetis K, Donnally III CJ. *Cervical Myelopathy*. StatPearls Publishing (NCBI Bookshelf), 2025.
- Jayarangaiah A, Lui F, Theetha Kariyanna P. *Lambert-Eaton Myasthenic Syndrome*. StatPearls Publishing (NCBI Bookshelf), 2023.
- Ourieff J, Scheckel B, Agarwal A. *Anatomy, Back, Trapezius*. StatPearls Publishing (NCBI Bookshelf).
- Bhatti KS, Maheshwary A, Sun CE. *Guillain-Barre Syndrome*. StatPearls Publishing (NCBI Bookshelf), 2026.
- Jabbari B, Lui F. *Frontal Lobe Syndrome*. StatPearls Publishing (NCBI Bookshelf), 2026.
- Casale J, Geiger Z. *Anatomy, Head and Neck, Posterior Neck Triangle*. StatPearls Publishing (NCBI Bookshelf).
- Emos MC, Agarwal S. *Neuroanatomy, Upper Motor Neuron Lesion*. StatPearls Publishing (NCBI Bookshelf).
- Park SB, Weishuhn LJ, Taqi M. *Winging of the Scapula*. StatPearls Publishing (NCBI Bookshelf), 2025.
- Nene Y, Jilani TN. *Neuroanatomy, Conus Medullaris*. StatPearls Publishing (NCBI Bookshelf).
- Das JM, Dua A, Nadi M. *Straight Leg Raise Test (Lasegue sign)*. StatPearls Publishing (NCBI Bookshelf), 2024.
- Davis DD, Kane SM. *Ulnar Nerve Entrapment*. StatPearls Publishing (NCBI Bookshelf), 2023.
- Dydyk AM, Hu Y, Hameed S. *Lumbosacral Plexopathy*. StatPearls Publishing (NCBI Bookshelf), 2025.
- Ahmad SS, Blair K, Kanukollu VM. *Optic Atrophy*. StatPearls Publishing (NCBI Bookshelf), 2024.
- Beloor Suresh A, Asuncion RMD. *Myasthenia Gravis*. StatPearls Publishing (NCBI Bookshelf), 2023.
- LaPelusa A, Asuncion RMD, Kentris M. *Muscular Dystrophy*. StatPearls Publishing (NCBI Bookshelf), 2024.
- Nagy H, Veerapaneni KD. *Myopathy*. StatPearls Publishing (NCBI Bookshelf), 2023.
- Patel P, Pobre T. *Electrodiagnostic Evaluation of Neuromuscular Junction Disorder*. StatPearls Publishing (NCBI Bookshelf).
- Jayaraman DK, Singh J. *Dysarthria*. StatPearls Publishing (NCBI Bookshelf), 2026.
- Thompson HS, Kardon RH. *The Argyll Robertson pupil*. J Neuroophthalmol 26:134-8, 2006.
- Thoomes EJ, van Geest S, van der Windt DA, et al.. *Value of physical tests in diagnosing cervical radiculopathy: a systematic review*. Spine J 18:179-189, 2018.
- Titulaer MJ, Lang B, Verschuuren JJ. *Lambert-Eaton myasthenic syndrome: from clinical characteristics to therapeutic strategies*. Lancet Neurol 10:1098-107, 2011.
- Touzé R, Bremond-Gignac D, Robert MP. *[Chiasmatic syndrome]*. J Fr Ophtalmol 44:84-98, 2021.
- Trobe JD. *Isolated third nerve palsies*. Semin Neurol 6:135-41, 1986.
- Turner C, Hilton-Jones D. *The myotonic dystrophies: diagnosis and management*. J Neurol Neurosurg Psychiatry 81:358-67, 2010.
- van Ballegoij WJ, Koehler PJ, ter Meulen BC. *The menace reflex*. Pract Neurol 15:233-5, 2015.
- Vidale S, Agostoni E. *Prehospital stroke scales and large vessel occlusion: A systematic review*. Acta Neurol Scand 138:24-31, 2018.
- Wu YT, Cafiero-Chin M, Marques C. *Wall-eyed bilateral internuclear ophthalmoplegia: review of pathogenesis, diagnosis, prognosis and management*. Clin Exp Optom 98:25-30, 2015.
- Yuen EC, So YT. *Sciatic neuropathy*. Neurol Clin 17:617-31, 1999.

### Estudios

- Adams KK, Jackson CE, Rauch RA, et al.. *Cervical myelopathy with false localizing sensory levels*. Arch Neurol 53:1155-8, 1996.
- Babyar SR, Smeragliuolo A, Albazron FM, et al.. *Lesion Localization of Poststroke Lateropulsion*. Stroke 50:1067-1073, 2019.
- Bassetti C, Bogousslavsky J, Regli F. *Sensory syndromes in parietal stroke*. Neurology 43:1942-9, 1993.
- Beckmann Y, Özakbaş S, Bülbül NG, et al.. *Reassessment of Lhermitte's sign in multiple sclerosis*. Acta Neurol Belg 115:605-8, 2015.
- Bertelli JA, Ghizoni MF, Soldado F. *Patterns of Brachial Plexus Stretch Palsy in a Prospective Series of 565 Surgically Treated Patients*. J Hand Surg Am 42:443-446.e2, 2017.
- Beume LA, Hieber M, Kaller CP, et al.. *Large Vessel Occlusion in Acute Stroke*. Stroke 49:2323-2329, 2018.
- Black FW, Bernard BA. *Constructional apraxia as a function of lesion locus and size in patients with focal brain damage*. Cortex 20:111-20, 1984.
- Boktor J, Wong F, Joseph VM, et al.. *Predictive value of post-void residual volume as an adjunctive tool in the clinical evaluation of cauda equina syndrome*. Bone Joint J 105-B:487-495, 2023.
- Bolaños I, Lozano D, Cantú C. *Internuclear ophthalmoplegia: causes and long-term follow-up in 65 patients*. Acta Neurol Scand 110:161-5, 2004.
- Brandt T, Steinke W, Thie A, et al.. *Posterior cerebral artery territory infarcts: clinical features, infarct topography, causes and outcome. Multicenter results and a review of the literature*. Cerebrovasc Dis 10:170-82, 2000.
- Bronisch FW. *Neurological diagnosis of the injury of the 5th lumbar vertebra; tibialis posterior reflex*. Nervenarzt 24:54-57, 1953.
- Chang MH, Liao KK, Cheung SC, et al.. *"Numb, clumsy hands" and tactile agnosia secondary to high cervical spondylotic myelopathy: a clinical and electrophysiological correlation*. Acta Neurol Scand 86:622-5, 1992.
- Cho HJ, Kang TH, Chang JH, et al.. *Neuroanatomical correlation of urinary retention in lateral medullary infarction*. Ann Neurol 77:726-33, 2015.
- de Seze J, Lucas C, Leclerc X, et al.. *One-and-a-half syndrome in pontine infarcts: MRI correlates*. Neuroradiology 41:666-9, 1999.
- Doets AY, Verboon C, van den Berg B, et al.. *Regional variation of Guillain-Barré syndrome*. Brain 141:2866-2877, 2018.
- Dosunmu EO, Hatt SR, Leske DA, et al.. *Incidence and Etiology of Presumed Fourth Cranial Nerve Palsy: A Population-based Study*. Am J Ophthalmol 185:110-114, 2018.
- Durieu I, Leys D. *[Lingual motility in unilateral hemispheric vascular complications. Study of the cortico-hypoglossal afferences]*. Rev Neurol (Paris) 150:844-9, 1994.
- Ertekin C, Bademkiran F, Tataroglu C, et al.. *Adductor T and H reflexes in humans*. Muscle Nerve 34:640-645, 2006.
- Esene IN, Meher A, Elzoghby MA, et al.. *Diagnostic performance of the medial hamstring reflex in L5 radiculopathy*. Surg Neurol Int 3:104, 2012.
- George AS, Abraham AP, Nair S, et al.. *The Prevalence of Physiological Anisocoria and its Clinical Significance - A Neurosurgical Perspective*. Neurol India 67:1500-1503, 2019.
- Godefroy O, Aarabi A, Dorchies F, et al.. *Functional architecture of executive processes: Evidence from verbal fluency and lesion mapping in stroke patients*. Cortex 164:129-143, 2023.
- Goh KJ, Tan CB, Tjia HT. *Sciatic neuropathies--a retrospective review of electrodiagnostic features in 29 patients*. Ann Acad Med Singap 25:566-9, 1996.
- Harrop JS, Naroji S, Maltenfort M, et al.. *Cervical myelopathy: a clinical and radiographic evaluation and correlation to cervical spondylotic myelopathy*. Spine (Phila Pa 1976) 35:620-4, 2010.
- Healton EB, Savage DG, Brust JC, et al.. *Neurologic aspects of cobalamin deficiency*. Medicine (Baltimore) 70:229-45, 1991.
- Hellmann MA, Djaldetti R, Luckman J, et al.. *Thoracic sensory level as a false localizing sign in cervical spinal cord and brain lesions*. Clin Neurol Neurosurg 115:54-6, 2013.
- Houten JK, Pasternack J, Norton RP. *Cervical Myelopathy without Symptoms in the Upper Extremities: Incidence and Presenting Characteristics*. World Neurosurg 132:e162-e168, 2019.
- Jensen OH. *The medial hamstring reflex in the level-diagnosis of a lumbar disc herniation*. Clin Rheumatol 6:570-574, 1987.
- Johkura K, Nakae Y, Yamamoto R, et al.. *Wrong-way deviation: contralateral conjugate eye deviation in acute supratentorial stroke*. J Neurol Sci 308:165-7, 2011.
- Kameyama T, Ando T. *[Epiconus Syndrome and Conus Syndrome]*. Brain Nerve 73:659-670, 2021.
- Kanji JN, Anglin RE, Hunt DL, et al.. *Does this patient with diabetes have large-fiber peripheral neuropathy?*. JAMA 303:1526-32, 2010.
- Karnath HO, Rennig J, Johannsen L, et al.. *The anatomy underlying acute versus chronic spatial neglect: a longitudinal study*. Brain 134:903-12, 2011.
- Katirji MB, Wilbourn AJ. *Common peroneal mononeuropathy: a clinical and electrophysiologic study of 116 lesions*. Neurology 38:1723-8, 1988.
- Kattah JC, Talkad AV, Wang DZ, et al.. *HINTS to diagnose stroke in the acute vestibular syndrome: three-step bedside oculomotor examination more sensitive than early MRI diffusion-weighted imaging*. Stroke 40:3504-10, 2009.
- Keane JR. *Cavernous sinus syndrome. Analysis of 151 cases*. Arch Neurol 53:967-71, 1996.
- Kim JS. *Restricted acral sensory syndrome following minor stroke. Further observation with special reference to differential severity of symptoms among individual digits*. Stroke 25:2497-502, 1994.
- Kim JS, Lee MC. *Stroke and restricted sensory syndromes*. Neuroradiology 36:258-63, 1994.
- Kim JS. *Restricted nonacral sensory syndrome*. Stroke 27:988-90, 1996.
- Kim JS, Bae YH. *Pure or predominant sensory stroke due to brain stem lesion*. Stroke 28:1761-4, 1997.
- Kim JS. *Asterixis after unilateral stroke: lesion location of 30 patients*. Neurology 56:533-6, 2001.
- Kim JS, Han YS. *Medial medullary infarction: clinical, imaging, and outcome study in 86 consecutive patients*. Stroke 40:3221-5, 2009.
- Ko HY, Ditunno JF Jr, Graziani V, et al.. *The pattern of reflex recovery during spinal shock*. Spinal Cord 37:402-9, 1999.
- Kumral E, Afsar N, Kirbas D, et al.. *Spectrum of medial medullary infarction: clinical and magnetic resonance imaging findings*. J Neurol 249:85-93, 2002.
- Lee JH, Lee JK, Park JS, et al.. *Characteristics of surgically treated Guyon canal syndrome: A multicenter retrospective study*. J Plast Reconstr Aesthet Surg 75:3269-3278, 2022.
- Liu GT, Ronthal M. *Reflex blink to visual threat*. J Clin Neuroophthalmol 12:47-56, 1992.
- Maloney WF, Younge BR, Moyer NJ. *Evaluation of the causes and accuracy of pharmacologic localization in Horner's syndrome*. Am J Ophthalmol 90:394-402, 1980.
- Mateen FJ, Cornblath DR, Jafari H, et al.. *Guillain-Barré Syndrome in India: population-based validation of the Brighton criteria*. Vaccine 29:9697-701, 2011.
- Metaireau M, Osiurak F, Seye A, et al.. *The neural correlates of limb apraxia: An anatomical likelihood estimation meta-analysis of lesion-symptom mapping studies in brain-damaged patients*. Neurosci Biobehav Rev 162:105720, 2024.
- Moghekar AR, Moghekar AR, Karli N, et al.. *Brachial plexopathies: etiology, frequency, and electrodiagnostic localization*. J Clin Neuromuscul Dis 9:243-7, 2007.
- Moulin T, Bogousslavsky J, Chopard JL, et al.. *Vascular ataxic hemiparesis: a re-evaluation*. J Neurol Neurosurg Psychiatry 58:422-7, 1995.
- Nagaratnam N, Davies D, Chen E. *Clinical effects of anterior cerebral artery infarction*. J Stroke Cerebrovasc Dis 7:391-7, 1998.
- Nakajima M, Hirayama K. *Midcervical central cord syndrome: numb and clumsy hands due to midline cervical disc protrusion at the C3-4 intervertebral level*. J Neurol Neurosurg Psychiatry 58:607-13, 1995.
- Nasreddine ZS, Phillips NA, Bédirian V, et al.. *The Montreal Cognitive Assessment, MoCA: a brief screening tool for mild cognitive impairment*. J Am Geriatr Soc 53:695-9, 2005.
- Núñez de Arenas-Arroyo S, Cavero-Redondo I, Torres-Costoso A, et al.. *Accuracy of the Most Common Provocation Tests for Diagnosing Carpal Tunnel Syndrome: A Systematic Review With Meta-analysis*. J Orthop Sports Phys Ther 52:522-531, 2022.
- Novy J, Carruzzo A, Maeder P, et al.. *Spinal cord ischemia: clinical and imaging patterns, pathogenesis, and outcomes in 27 patients*. Arch Neurol 63:1113-20, 2006.
- Paciaroni M, Bogousslavsky J. *Pure sensory syndromes in thalamic stroke*. Eur Neurol 39:211-7, 1998.
- Patel SV, Mutyala S, Leske DA, et al.. *Incidence, associations, and evaluation of sixth nerve palsy using a population-based method*. Ophthalmology 111:369-75, 2004.
- Patel SV, Holmes JM, Hodge DO, et al.. *Diabetes and hypertension in isolated sixth nerve palsy: a population-based study*. Ophthalmology 112:760-3, 2005.
- Pouw MH, van de Meent H, van Middendorp JJ, et al.. *Relevance of the diagnosis traumatic cervical Brown-Séquard-plus syndrome: an analysis based on the neurological and functional recovery in a prospective cohort of 148 patients*. Spinal Cord 48:614-8, 2010.
- Ross DA, Ross MN. *Diagnosis and Treatment of C4 Radiculopathy*. Spine (Phila Pa 1976) 41:1790-1794, 2016.
- Roth EJ, Park T, Pang T, et al.. *Traumatic cervical Brown-Sequard and Brown-Sequard-plus syndromes: the spectrum of presentations and outcomes*. Paraplegia 29:582-9, 1991.
- Sacco RL, Freddo L, Bello JA, et al.. *Wallenberg's lateral medullary syndrome. Clinical-magnetic resonance imaging correlations*. Arch Neurol 50:609-14, 1993.
- Sakakibara R, Hattori T, Yasuda K, et al.. *Micturitional disturbance and the pontine tegmental lesion: urodynamic and MRI analyses of vascular cases*. J Neurol Sci 141:105-10, 1996.
- Sands KA, Shahripour RB, Kumar G, et al.. *Acute Isolated Central Facial Palsy as Manifestation of Middle Cerebral Artery Ischemia*. J Neuroimaging 26:499-502, 2016.
- Sato N, Okita G, Uchiyama S, et al.. *Ulnar neuropathy at the elbow in 413 Japanese patients: An assessment of pathological elbow lesions and neurological severity*. J Orthop Sci 25:235-240, 2020.
- Schmahmann JD, Ko R, MacMore J. *The human basis pontis: motor syndromes and topographic organization*. Brain 127:1269-91, 2004.
- Schonewille WJ, Tuhrim S, Singer MB, et al.. *Diffusion-weighted MRI in acute lacunar syndromes. A clinical-radiological correlation study*. Stroke 30:2066-9, 1999.
- Seghier ML. *Symptomatology after damage to the angular gyrus through the lenses of modern lesion-symptom mapping*. Cortex 179:77-90, 2024.
- Shelley BP, Harishchandra P, Devadas AK. *Selective Hand Motor Cortex Lesions Masquerading as "Pseudoperipheral Nerve Palsy"*. Ann Indian Acad Neurol 23:688-693, 2020.
- Shields M, Sinkar S, Chan W, et al.. *Parinaud syndrome: a 25-year (1991-2016) review of 40 consecutive adult cases*. Acta Ophthalmol 95:e792-e793, 2017.
- Simmons Z, Biller J, Beck DW, et al.. *Painless compressive cervical myelopathy with false localizing sensory findings*. Spine (Phila Pa 1976) 11:869-72, 1986.
- Singer OC, Humpich MC, Laufs H, et al.. *Conjugate eye deviation in acute stroke: incidence, hemispheric asymmetry, and lesion pattern*. Stroke 37:2726-32, 2006.
- Snider BA, Eren F, Reeves RK, et al.. *The International Standards for Neurological Classification of Spinal Cord Injury: Classification Accuracy and Challenges*. Top Spinal Cord Inj Rehabil 29:1-15, 2023.
- Son EJ, Bang JH, Kang JG. *Anterior inferior cerebellar artery infarction presenting with sudden hearing loss and vertigo*. Laryngoscope 117:556-8, 2007.
- Stino AM, Smith BE, Temkit M, et al.. *Hypoglossal nerve palsy: 245 cases*. Muscle Nerve 54:1050-1054, 2016.
- Tabrah J, Wilson N, Phillips D, et al.. *Can digital rectal examination be used to detect cauda equina compression in people presenting with acute cauda equina syndrome? A systematic review and meta-analysis of diagnostic test accuracy studies*. Musculoskelet Sci Pract 58:102523, 2022.
- Tawa N, Rhoda A, Diener I. *Accuracy of clinical neurological examination in diagnosing lumbo-sacral radiculopathy: a systematic literature review*. BMC Musculoskelet Disord 18:93, 2017.
- Thomas KE, Hasbun R, Jekel J, et al.. *The diagnostic accuracy of Kernig's sign, Brudzinski's sign, and nuchal rigidity in adults with suspected meningitis*. Clin Infect Dis 35:46-52, 2002.
- Titulaer MJ, Wirtz PW, Kuks JB, et al.. *The Lambert-Eaton myasthenic syndrome 1988-2008: a clinical picture in 97 patients*. J Neuroimmunol 201-202:153-8, 2008.
- Urban PP, Wicht S, Vukurevic G, et al.. *Dysarthria in acute ischemic stroke: lesion topography, clinicoradiologic correlation, and etiology*. Neurology 56:1021-7, 2001.
- van Alfen N, van Engelen BG. *The clinical spectrum of neuralgic amyotrophy in 246 cases*. Brain 129:438-50, 2006.
- van Boxtel MP, Bosma H, Jolles J, et al.. *Prevalence of primitive reflexes and the relationship with cognitive change in healthy adults: a report from the Maastricht Aging Study*. J Neurol 253:935-41, 2006.
- van der Windt DA, Simons E, Riphagen II, et al.. *Physical examination for lumbar radiculopathy due to disc herniation in patients with low-back pain*. Cochrane Database Syst Rev 2010:CD007431, 2010.
- Vucic S, Ferguson TA, Cummings C, et al.. *Gold Coast diagnostic criteria: Implications for ALS diagnosis and clinical trial enrollment*. Muscle Nerve 64:532-537, 2021.
- Watson RT, Heilman KM. *Callosal apraxia*. Brain 106 (Pt 2):391-403, 1983.
- Wolf ME, Rausch HW, Eisele P, et al.. *Acute Corticonuclear Tract Ischemic Stroke with Isolated Central Facial Palsy*. J Stroke Cerebrovasc Dis 28:495-498, 2019.
- Zalewski NL, Rabinstein AA, Krecke KN, et al.. *Characteristics of Spontaneous Spinal Cord Infarction and Proposed Diagnostic Criteria*. JAMA Neurol 76:56-63, 2019.

### Informes de caso

- Amin OS, Zangana HM, Ameen NA. *The striatocapsular infarction and its aftermaths*. BMJ Case Rep, 2010.
- Inoue R, McConville C, Offerle L, et al.. *Onion Skin Pattern of Facial Sensory Loss in Central Pontine Hemorrhage*. Neurohospitalist 16:319-320, 2026.
- Kesserwani H. *Difficulty Standing on the Tiptoes? Think of an Epiconus Syndrome: A Case Report and a Review of the Pathobiology of the Conus and Epiconus*. Cureus 13:e12724, 2021.
- Romano JG, Bradley WG, Green B. *High cervical myelopathy presenting with the numb clumsy hand syndrome*. J Neurol Sci 140:137-40, 1996.
- Zhuang I, Kini A, Othman BA, et al.. *Abducens nerve palsy and ipsilateral Horner syndrome as the presenting finding of carotid cavernous fistula*. Can J Ophthalmol 54:e247-e249, 2019.

## Licencia y contacto

© 2026 José Pérez Cano. El código propio se ofrece bajo la [PolyForm Strict License 1.0.0](LICENSE.md). [Aviso de licencia](NOTICE.md) · [Contacto](mailto:joseperez2000@hotmail.es)
