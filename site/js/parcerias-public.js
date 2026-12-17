(() => {
  'use strict';

  function applyPhoneMask(input) {
    const digits = String(input.value || '').replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 2) {
      input.value = digits.length ? `(${digits}` : '';
    } else if (digits.length <= 6) {
      input.value = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    } else if (digits.length <= 10) {
      input.value = `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    } else {
      input.value = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('parceriaForm');
    if (!form) return;

    const websiteUrl = document.getElementById('parWebsiteUrl');
    const nomeInput = document.getElementById('parNome');
    const telefoneInput = document.getElementById('parTelefone');
    const tipoSelect = document.getElementById('parTipo');
    const instagramInput = document.getElementById('parInstagram');
    const btnAddExtra = document.getElementById('btnAddParExtra');
    const extraContainer = document.getElementById('parExtraLinksContainer');
    const descricaoInput = document.getElementById('parDescricao');
    const alertBox = document.getElementById('parceriaFormAlert');
    const submitBtn = document.getElementById('submitParceriaBtn');

    const successModal = document.getElementById('parceriaSuccessModal');
    const modalCode = document.getElementById('parModalCode');
    const closeModalBtn = document.getElementById('closeParceriaModalBtn');
    const confirmModalBtn = document.getElementById('confirmParceriaBtn');

    if (telefoneInput) {
      telefoneInput.addEventListener('input', () => applyPhoneMask(telefoneInput));
    }

    if (btnAddExtra && extraContainer) {
      const channels = [
        { value: 'TikTok', label: 'TikTok', placeholder: '@seutiktok' },
        { value: 'Kwai', label: 'Kwai', placeholder: '@seukwai' },
        { value: 'Site', label: 'Site', placeholder: 'https://seusite.com.br' },
        { value: 'YouTube', label: 'YouTube', placeholder: '@seucanal' }
      ];

      btnAddExtra.addEventListener('click', () => {
        if (extraContainer.children.length >= 5) return;
        if (extraContainer.querySelector('.par-extra-chooser')) return;

        const chooser = document.createElement('div');
        chooser.className = 'par-extra-chooser';
        chooser.style.display = 'flex';
        chooser.style.flexWrap = 'wrap';
        chooser.style.alignItems = 'center';
        chooser.style.gap = '6px';

        channels.forEach((ch) => {
          const pill = document.createElement('button');
          pill.type = 'button';
          pill.textContent = ch.label;
          pill.style.padding = '7px 12px';
          pill.style.borderRadius = '999px';
          pill.style.border = '1px solid #D5DDD2';
          pill.style.background = '#FAFBF9';
          pill.style.color = '#122B0C';
          pill.style.fontSize = '12px';
          pill.style.fontWeight = '700';
          pill.style.cursor = 'pointer';

          pill.addEventListener('click', () => {
            const field = document.createElement('div');
            field.className = 'par-extra-field';
            field.dataset.channel = ch.value;
            field.style.display = 'flex';
            field.style.flexDirection = 'column';
            field.style.gap = '6px';

            const lbl = document.createElement('span');
            lbl.className = 'form-label';
            lbl.style.marginBottom = '0';
            lbl.textContent = ch.label;

            const row = document.createElement('div');
            row.style.display = 'flex';
            row.style.alignItems = 'center';
            row.style.gap = '8px';

            const inp = document.createElement('input');
            inp.type = 'text';
            inp.className = 'form-control';
            inp.maxLength = 150;
            inp.placeholder = ch.placeholder;

            const rmBtn = document.createElement('button');
            rmBtn.type = 'button';
            rmBtn.setAttribute('aria-label', 'Remover campo');
            rmBtn.textContent = '×';
            rmBtn.style.width = '38px';
            rmBtn.style.height = '42px';
            rmBtn.style.flex = '0 0 38px';
            rmBtn.style.borderRadius = '10px';
            rmBtn.style.border = '1px solid #D5DDD2';
            rmBtn.style.background = '#F1F5F0';
            rmBtn.style.color = '#122B0C';
            rmBtn.style.fontSize = '18px';
            rmBtn.style.cursor = 'pointer';
            rmBtn.addEventListener('click', () => field.remove());

            row.append(inp, rmBtn);
            field.append(lbl, row);
            chooser.replaceWith(field);
            inp.focus();
          });
          chooser.appendChild(pill);
        });

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.setAttribute('aria-label', 'Cancelar');
        cancelBtn.textContent = '×';
        cancelBtn.style.width = '32px';
        cancelBtn.style.height = '32px';
        cancelBtn.style.borderRadius = '10px';
        cancelBtn.style.border = '1px solid #D5DDD2';
        cancelBtn.style.background = '#F1F5F0';
        cancelBtn.style.color = '#122B0C';
        cancelBtn.style.fontSize = '16px';
        cancelBtn.style.cursor = 'pointer';
        cancelBtn.addEventListener('click', () => chooser.remove());
        chooser.appendChild(cancelBtn);

        extraContainer.appendChild(chooser);
      });
    }

    function closeSuccessModal() {
      if (successModal) successModal.classList.add('is-hidden');
    }

    if (closeModalBtn) closeModalBtn.addEventListener('click', closeSuccessModal);
    if (confirmModalBtn) confirmModalBtn.addEventListener('click', closeSuccessModal);
    if (successModal) {
      successModal.addEventListener('click', (e) => {
        if (e.target === successModal) closeSuccessModal();
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (alertBox) {
        alertBox.className = 'form-feedback';
        alertBox.textContent = '';
      }

      const nome = (nomeInput.value || '').trim();
      const telefone = (telefoneInput.value || '').trim();
      const digits = telefone.replace(/\D/g, '');
      const descricao = (descricaoInput.value || '').trim();
      let tiktok = '';
      const extras = [];
      let missingChannel = false;

      if (extraContainer) {
        Array.from(extraContainer.querySelectorAll('.par-extra-field')).forEach((field) => {
          const inp = field.querySelector('input');
          const ch = field.dataset.channel || '';
          const val = inp ? inp.value.trim() : '';
          if (ch && !val) missingChannel = true;
          if (ch && val) {
            if (ch === 'TikTok' && !tiktok) tiktok = val;
            extras.push(`${ch}: ${val}`);
          }
        });
      }

      if (missingChannel) {
        if (alertBox) {
          alertBox.className = 'form-feedback is-error';
          alertBox.textContent = 'Preencha ou remova o canal adicionado antes de enviar.';
        }
        return;
      }

      const instagramVal = (instagramInput.value || '').trim();
      if (!instagramVal && !tiktok && extras.length === 0) {
        if (alertBox) {
          alertBox.className = 'form-feedback is-error';
          alertBox.textContent = 'Informe ao menos um perfil de rede social (Instagram ou outro canal).';
        }
        if (instagramInput) instagramInput.focus();
        return;
      }

      const errNome = document.getElementById('err-parNome');
      const errTelefone = document.getElementById('err-parTelefone');
      const errDescricao = document.getElementById('err-parDescricao');
      if (errNome) errNome.style.display = nome.length >= 2 ? 'none' : 'block';
      if (errTelefone) errTelefone.style.display = (digits.length >= 10 && digits.length <= 11) ? 'none' : 'block';
      if (errDescricao) errDescricao.style.display = descricao.length >= 5 ? 'none' : 'block';

      if (nome.length < 2 || digits.length < 10 || digits.length > 11 || descricao.length < 5) {
        if (alertBox) {
          alertBox.className = 'form-feedback is-error';
          alertBox.textContent = 'Por favor, preencha corretamente os campos obrigatórios.';
        }
        return;
      }

      submitBtn.disabled = true;
      try {
        const res = await fetch('/api/parcerias', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify({
            website_url: websiteUrl ? websiteUrl.value : '',
            nome,
            telefone,
            tipo_parceria: tipoSelect ? tipoSelect.value : 'Influencers',
            instagram: (instagramInput.value || '').trim(),
            tiktok,
            outros_links: extras,
            descricao,
            origem: 'Site'
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.message || 'Erro ao enviar proposta de parceria.');
        }

        form.reset();
        if (extraContainer) extraContainer.replaceChildren();
        if (modalCode) modalCode.textContent = `#${data.codigo || 'BOSS'}`;
        if (successModal) successModal.classList.remove('is-hidden');
      } catch (err) {
        if (alertBox) {
          alertBox.className = 'form-feedback is-error';
          alertBox.textContent = err.message || 'Não foi possível enviar sua proposta.';
        }
      } finally {
        submitBtn.disabled = false;
      }
    });
  });
})();
