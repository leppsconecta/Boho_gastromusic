'use strict';

(function () {
  const PAGE_SIZE = 20;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const STORE_PREFIX = 'consumacoes:list:';

  const STATUS_OPTIONS = [
    { value: 'pendente', label: 'Pendente' },
    { value: 'utilizado', label: 'Consumido' },
    { value: 'expirado', label: 'Expirado' }
  ];

  const STATUS_LABELS = {
    pendente: 'Pendente',
    utilizado: 'Consumido',
    expirado: 'Expirado'
  };

  const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const WEEKDAY_FULL_LABELS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const MONTH_SHORT_NAMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const MONTH_FULL_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  function normalizeText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function formatIsoToBrDateTime(isoStr) {
    if (!isoStr) return '--/--/---- --:--';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '--/--/---- --:--';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} - ${hh}:${min}`;
  }

  function formatPhone(raw) {
    const digits = String(raw || '').replace(/\D/g, '').slice(0, 11);
    if (digits.length === 11) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    if (digits.length === 10) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    return raw || '';
  }

  function formatDisplayDate(dateKey) {
    if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey || '--';
    const [y, m, d] = dateKey.split('-');
    return `${d}/${m}/${y}`;
  }

  function formatShortDate(dateKey) {
    if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey || '--';
    const [, m, d] = dateKey.split('-');
    return `${d}/${m}`;
  }

  function toDateKeyLocal(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function cloneRecorrencia(rec) {
    if (!rec) return null;
    return JSON.parse(JSON.stringify(rec));
  }

  window.BossConsumacoesState = {
    PAGE_SIZE,
    SVG_NS,
    STORE_PREFIX,
    STATUS_OPTIONS,
    STATUS_LABELS,
    WEEKDAY_LABELS,
    WEEKDAY_FULL_LABELS,
    MONTH_SHORT_NAMES,
    MONTH_FULL_NAMES,
    normalizeText,
    formatIsoToBrDateTime,
    formatPhone,
    formatDisplayDate,
    formatShortDate,
    toDateKeyLocal,
    cloneRecorrencia
  };
})();
