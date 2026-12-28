import { Link } from 'react-router'

/** Même message que `public/404.html`, pour un lien inconnu suivi dans l'appli ou sans réseau. */
export default function NotFoundPage() {
  return (
    <section className="mx-auto w-full max-w-xl py-8 text-center">
      <img src="/chloe-buste.svg" alt="" width={176} height={200} className="mx-auto h-36 w-auto" />

      <div className="pop-card">
        <p className="pop-eyebrow">Erreur 404</p>
        <h1 className="pop-title mt-2">Cette page n’existe pas</h1>
        <p className="mt-3 leading-7">Le lien est peut-être ancien ou mal recopié.</p>

        <Link to="/" className="pop-btn pop-btn-primary pop-btn-lg mt-5">
          Retour à l’accueil
        </Link>
      </div>
    </section>
  )
}
