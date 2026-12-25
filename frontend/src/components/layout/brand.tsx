import styles from "./brand.module.css";

export function Brand({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <span className={styles.monogram} role="img" aria-label="Monograma SV">
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none" strokeWidth="2.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.2 9.2H9.1a3.2 3.2 0 0 0 0 6.4h1.8a3.55 3.55 0 0 1 0 7.1H5.75" stroke="currentColor" />
          <path d="m16.35 9.2 5.1 13.5 5.2-13.5" className={styles.accentStroke} />
        </svg>
      </span>
    );
  }
  return <span className={styles.wordmark} role="img" aria-label="SalValor"><span>SAL</span><span className={styles.accent}>VALOR</span></span>;
}
