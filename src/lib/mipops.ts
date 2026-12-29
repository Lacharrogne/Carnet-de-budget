import data from '../data/mipops.json'

export type MipopImage = { fichier: string; largeur: number; hauteur: number }

export type MipopCharacter = {
  id: string
  nom: string
  carnet: string
  alt: string
  poses: Partial<Record<string, MipopImage>>
}

export const MIPOPS: MipopCharacter[] = data.personnages
const SCENES: Record<string, MipopImage> = data.scenes

/** Fichier d'un personnage dans une pose, ou d'une scène (« trio-budget », « les-neuf »). */
export function mipopImage(nom: string, pose = 'base'): MipopImage {
  const image = SCENES[nom] ?? MIPOPS.find((mipop) => mipop.id === nom)?.poses[pose]
  if (!image) throw new Error(`Mipop inconnu, ${nom} (${pose})`)
  return image
}

/** Adresses de tous les dessins embarqués, pour les garder avant une coupure de réseau. */
export function mipopFiles(): string[] {
  const images = [...MIPOPS.flatMap((mipop) => Object.values(mipop.poses)), ...Object.values(SCENES)]
  return images.flatMap((image) => (image ? [`/mipops/${image.fichier}`] : []))
}
