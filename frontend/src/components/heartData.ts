export type PartId = 'ra' | 'rv' | 'la' | 'lv' | 'aorta' | 'pa' | 'vc' | 'pv' | 'lungs' | 'coronary' | 'veins' | 'valves'

export const PARTS: Record<PartId, { name: string; info: string; oxygen: 'low' | 'high' | 'both' }> = {
  ra: { name: 'Right atrium', oxygen: 'low', info: 'Receives deoxygenated blood from the body through the vena cava, then passes it to the right ventricle through the tricuspid valve.' },
  rv: { name: 'Right ventricle', oxygen: 'low', info: 'Pumps deoxygenated blood into the pulmonary artery, which takes it to the lungs.' },
  la: { name: 'Left atrium', oxygen: 'high', info: 'Receives oxygenated blood from the lungs through the pulmonary veins, then passes it to the left ventricle through the mitral (bicuspid) valve.' },
  lv: { name: 'Left ventricle', oxygen: 'high', info: 'Has the thickest muscular wall. Pumps oxygenated blood at high pressure into the aorta, to the whole body.' },
  aorta: { name: 'Aorta', oxygen: 'high', info: 'The largest artery. Carries oxygenated blood from the left ventricle to every part of the body.' },
  pa: { name: 'Pulmonary artery', oxygen: 'low', info: 'The only artery that carries deoxygenated blood — from the right ventricle to the lungs.' },
  vc: { name: 'Vena cava', oxygen: 'low', info: 'Large veins that bring deoxygenated blood from the body back to the right atrium.' },
  pv: { name: 'Pulmonary veins', oxygen: 'high', info: 'The only veins that carry oxygenated blood — from the lungs to the left atrium.' },
  coronary: { name: 'Coronary arteries', oxygen: 'high', info: 'Small arteries on the surface of the heart that supply the heart muscle itself with oxygen-rich blood. A blockage here causes a heart attack.' },
  veins: { name: 'Cardiac veins', oxygen: 'low', info: 'Veins on the heart surface that collect used (deoxygenated) blood from the heart muscle and drain it into the coronary sinus, which empties into the right atrium.' },
  valves: { name: 'Heart valves', oxygen: 'both', info: 'Four one-way valves (tricuspid, pulmonary, mitral and aortic). The thin cords, called chordae tendineae, hold the valve flaps so blood cannot flow backwards.' },
  lungs: { name: 'Lungs', oxygen: 'both', info: 'Blood picks up oxygen and gives off carbon dioxide here. This is where blue blood becomes red.' },
}

