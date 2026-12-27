// light/README.md @ 78a11b6. Distances in metres, speeds in m/s at normal playback.
export const profiles = {
  engineer: [0.75,2.3,0.39], student: [0.78,2.2,0.30],
  granny: [0.36,1.1,0.29], boss: [0.74,2.0,0.38],
  runner: [1.13,2.7,0.38], rider: [1.09,2.4,0.43],
  uncle: [0.66,1.6,0.36], pupil: [0.80,2.3,0.30],
  clerk: [0.84,1.9,0.33], lanky: [0.98,2.3,0.49]
}
export const looks = [
  'engineer-tee','engineer-oxford','engineer-mhoodie',
  'student-crew','student-hoodie','student-vest','student-knit','student-pleat','student-dress',
  'granny','boss','runner','rider','uncle','pupil','clerk','lanky'
]
export function profile(look) {
  if (!looks.includes(look)) throw new Error('未知造型 '+look)
  const [Walk,Run,seatBehind] = profiles[look.split('-')[0]]
  return {Walk,Run,seatBehind}
}
export const loops = ['Idle','Walk','Run','Sit','SitTalk']
export const motions = [...loops,'Wave','Bow','Talk','Cheer','Nod','Shake','Point','Clap','Give','SitDown','StandUp']
export function level(distance,previous) {
  // Hysteresis on retreat. Never select the low-detail mouth below 14 m.
  if (distance < 5 || (previous===0 && distance < 5.5)) return 0
  if (distance < 14 || (previous!=null && previous!==2 && distance < 14.5)) return 1
  return 2
}
