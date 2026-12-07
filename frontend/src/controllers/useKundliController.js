import { useState, useEffect } from 'react';
import { astrologyModel } from '../models/astrologyModel.js';

export function useKundliController(user, profileData) {
  const [form, setForm] = useState({ fullName: '', dob: '', tob: '', pob: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (profileData?.birthProfiles?.length) {
      const bp = profileData.birthProfiles[0];
      setForm({
        fullName: bp.full_name || user?.full_name || '',
        dob: bp.dob ? String(bp.dob).slice(0, 10) : '',
        tob: bp.tob || '',
        pob: bp.pob || ''
      });
    } else if (user) {
      setForm((prev) => ({ ...prev, fullName: prev.fullName || user.full_name }));
    }
  }, [profileData, user]);

  const submitKundli = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await astrologyModel.generateKundli(form);
      setResult(res);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message || 'Could not generate Kundli');
    } finally {
      setLoading(false);
    }
  };

  const resetKundli = () => setResult(null);

  return {
    form,
    setForm,
    loading,
    error,
    result,
    submitKundli,
    resetKundli
  };
}
