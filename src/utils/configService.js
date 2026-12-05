// src/utils/configService.js
import { supabase } from '../context/SupabaseContext'; // Adapte selon ton client Supabase

// Récupérer le mode actuel
export const getCurrentMode = async () => {
  try {
    const { data, error } = await supabase
      .from('parametres')
      .select('valeur')
      .eq('cle', 'mode_approvisionnement')
      .single();
    
    if (error) throw error;
    return data.valeur;
  } catch (err) {
    console.error('Erreur lecture mode:', err);
    return 'COURSIER'; // Fallback
  }
};

// Changer le mode
export const changerMode = async (nouveauMode, adminEmail) => {
  try {
    // 1. Mise à jour dans la base
    const { error } = await supabase
      .from('parametres')
      .update({ valeur: nouveauMode, updated_at: new Date() })
      .eq('cle', 'mode_approvisionnement');
    
    if (error) throw error;

    // 2. Log de sécurité (optionnel mais recommandé)
    await supabase.from('admin_logs').insert([{
      admin_email: adminEmail,
      action: 'CHANGEMENT_MODE',
      details: `Passage en mode ${nouveauMode}`,
      created_at: new Date()
    }]);

    return { success: true };
  } catch (err) {
    console.error('Erreur changement mode:', err);
    return { success: false, error: err.message };
  }
};