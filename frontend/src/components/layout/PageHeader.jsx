import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

export default function PageHeader({ eyebrow, title, copy, backTo = '/', backLabel = 'Back to home', children }) {
  return (
    <div className="page-head">
      <div className="container">
        <motion.div
          className="page-head__inner"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <Link to={backTo} className="page-head__back">
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5M11 18l-6-6 6-6" />
            </svg>
            {backLabel}
          </Link>
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h1 className="page-head__title font-display">{title}</h1>
          {copy && <p className="page-head__copy">{copy}</p>}
          {children}
        </motion.div>
      </div>
    </div>
  );
}
