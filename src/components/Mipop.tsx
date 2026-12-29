import type { CSSProperties } from 'react'

import { MIPOPS, mipopImage } from '../lib/mipops'

type MipopProps = {
  /** Un personnage (« chef ») ou une scène (« trio-recettes »). */
  nom: string
  pose?: string
  /** À côté d'un texte qui dit déjà tout : ignoré par les lecteurs d'écran. */
  decoratif?: boolean
  /** Texte alternatif d'une scène ; un personnage a déjà le sien. */
  alt?: string
  /** Visible dès l'ouverture de la page : chargé sans attendre. */
  immediat?: boolean
  className?: string
  style?: CSSProperties
}

/**
 * Affiche un Mipop. Les dessins viennent de `public/mipops/` et ne se modifient
 * pas ; largeur et hauteur réservent la place avant le chargement.
 */
export default function Mipop({ nom, pose, decoratif = false, alt, immediat = false, className = '', style }: MipopProps) {
  const image = mipopImage(nom, pose)
  const text = alt ?? MIPOPS.find((mipop) => mipop.id === nom)?.alt ?? ''

  return (
    <img
      src={`/mipops/${image.fichier}`}
      width={image.largeur}
      height={image.hauteur}
      alt={decoratif ? '' : text}
      loading={immediat ? undefined : 'lazy'}
      draggable={false}
      className={`mipop ${className}`}
      style={style}
    />
  )
}
