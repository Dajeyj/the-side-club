// Config en JavaScript : sur Hostinger, le compilateur natif de Next (SWC) ne se charge pas (glibc trop ancienne)
// et la version de secours ne sait pas lire un next.config.ts.
// cacheComponents désactivé : toutes les pages dépendent de la session et de l'heure (stock, fin de vente).
/** @type {import('next').NextConfig} */
const nextConfig = {};

export default nextConfig;
