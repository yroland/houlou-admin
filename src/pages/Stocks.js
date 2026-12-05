import React, { useState, useEffect } from 'react';
import { supabaseFetch } from '../lib/supabaseAdmin';

export default function Stocks() {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updateId, setUpdateId] = useState(null);
  const [newQty, setNewQty] = useState('');

  const loadStocks = async () => {
    try {
      setLoading(true);
      // On joint la table stocks avec la table produits pour avoir le nom
      const data = await supabaseFetch('stocks?select=*,produits(nom,image)&order=produit_id');
      setStocks(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadStocks(); }, []);

  // Mettre à jour manuellement une quantité (Réapprovisionnement)
  const handleUpdateStock = async (stockId, produitId) => {
    if (!newQty || isNaN(newQty)) return;
    try {
      await supabaseFetch(`stocks?id=eq.${stockId}`, {
        method: 'PATCH',
        headers: { 'Prefer': 'return=minimal' },
        body: JSON.stringify({ quantite_disponible: parseInt(newQty), updated_at: new Date() })
      });
      alert('✅ Stock mis à jour !');
      setUpdateId(null);
      setNewQty('');
      loadStocks();
    } catch (err) {
      alert(`❌ Erreur : ${err.message}`);
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Gestion des Stocks</h1>
          <p className="text-gray-600 text-sm">Suivez l'état de vos produits dans l'entrepôt</p>
        </div>
        <button onClick={loadStocks} className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg font-semibold text-sm">
          🔄 Actualiser
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <p className="text-gray-500">⏳ Chargement...</p>
        ) : (
          stocks.map((stock) => {
            const isLow = stock.quantite_disponible <= stock.seuil_alerte;
            return (
              <div key={stock.id} className={`bg-white rounded-xl shadow-sm p-5 border ${isLow ? 'border-red-300 bg-red-50' : 'border-gray-100'}`}>
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center text-2xl">
                    {stock.produits?.image?.startsWith('http') ? (
                      <img src={stock.produits.image} alt="img" className="w-full h-full object-cover rounded-lg" />
                    ) : (
                      stock.produits?.image || '📦'
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-800">{stock.produits?.nom || 'Produit'}</h3>
                    <p className="text-xs text-gray-500">Emplacement: {stock.emplacement || 'Non défini'}</p>
                  </div>
                </div>

                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-xs text-gray-500">Quantité en stock</p>
                    <p className={`text-3xl font-bold ${isLow ? 'text-red-600' : 'text-[#2E7D32]'}`}>
                      {stock.quantite_disponible}
                    </p>
                  </div>
                  <button 
                    onClick={() => { setUpdateId(stock.id); setNewQty(stock.quantite_disponible); }}
                    className="text-blue-600 text-sm font-semibold"
                  >
                    ✏️ Modifier
                  </button>
                </div>

                {updateId === stock.id && (
                  <div className="mt-4 pt-4 border-t border-gray-200 flex gap-2">
                    <input
                      type="number"
                      value={newQty}
                      onChange={(e) => setNewQty(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      placeholder="Nouvelle quantité"
                    />
                    <button onClick={() => handleUpdateStock(stock.id, stock.produit_id)} className="bg-[#2E7D32] text-white px-4 py-2 rounded-lg text-sm">OK</button>
                  </div>
                )}

                {isLow && (
                  <p className="mt-3 text-xs text-red-600 font-bold">⚠️ Stock faible ! Pensez à réapprovisionner.</p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}