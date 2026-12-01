'use strict';
/*
 * PUNTO PREVISTO: recupero automatico dei dettagli da fonti esterne.
 *
 * Qui arriverà (vedi PIANO.md, passi 5-6) la ricerca per titolo di:
 *   copertina, generi, anno, piattaforme in Italia, eventuali costi extra, link.
 *
 * Contratto che l'app si aspetta da cercaDettagli(titolo, tipo):
 *   ritorna null se non trova nulla, altrimenti un oggetto come
 *   {
 *     copertina: 'https://…jpg',
 *     generi: ['Dramma'],
 *     anno: 2024,
 *     link: 'https://…',
 *     piattaforme: [{ nome: 'Netflix', costoExtra: null, link: 'https://…' },
 *                   { nome: 'Prime Video', costoExtra: 'Noleggio 3,99 €', link: '…' }],
 *     stagioni: [10, 8, 8]   // solo serie: episodi per stagione
 *   }
 *
 * Regole:
 *   - Solo lettura di informazioni: MAI acquisti, noleggi o pagamenti (linea rossa).
 *   - I costi extra si MOSTRANO soltanto, come avviso.
 *   - Nessuna chiave segreta in questo file né in git.
 *   - L'app usa questi dati solo per riempire campi vuoti: non tocca mai
 *     visti, "Sto guardando" o spunte degli episodi.
 */
window.Fonti = {
  attivo: false,
  async cercaDettagli(titolo, tipo) {
    return null;
  }
};
