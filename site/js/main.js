/**
 * THE BOSS Burger — Jundiaí (bohoburguerjundiai.com.br)
 * Script principal:
 * 1. Rolagem suave ao escrolar a página (Lenis no desktop / nativo fluido no mobile)
 * 2. Transição suave e contínua das imagens full-size do Hero
 * 3. Efeito Reveal suave ao escrolar
 * 4. Seção "Estamos contratando":
 *    - Envio direto para o banco de dados Supabase (schema bohoburguerjundiai)
 *    - Upload de currículo para o Storage
 *    - Tela de sucesso completa com protocolo
 *    - Proteção estrita contra Double-Click
 *    - Rate Limiting e envio seguro via API Serverless
 */

document.addEventListener('DOMContentLoaded', () => {
  /* -----------------------------------------------------------
   * 0. ABERTURA DO SITE (Fade suave)
   * ----------------------------------------------------------- */
  const siteIntro = document.getElementById('siteIntro');

  if (siteIntro) {
    requestAnimationFrame(() => {
      siteIntro.classList.add('is-leaving');
      setTimeout(() => {
        siteIntro.classList.add('is-hidden');
      }, 650);
    });
  }
  /* -----------------------------------------------------------
   * 1. ROLAGEM SUAVE AO ESCROLAR A PÁGINA (Lenis Smooth Scroll Fluido -20% velocidade)
   * ----------------------------------------------------------- */
  let lenisInstance = null;

  if (typeof window.Lenis !== 'undefined') {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouchOrMobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768;

    if (!prefersReducedMotion && !isTouchOrMobile) {
      lenisInstance = new window.Lenis({
        lerp: 0.1,
        duration: 1.0,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        gestureOrientation: 'vertical',
        smoothWheel: true,
        wheelMultiplier: 0.9,
        syncTouch: false,
        infinite: false
      });

      window.__lenis = lenisInstance;

      function raf(time) {
        lenisInstance.raf(time);
        requestAnimationFrame(raf);
      }

      requestAnimationFrame(raf);
    }
  }

  // Rolagem suave para links de âncoras (ex: #trabalhe-conosco)
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const targetId = anchor.getAttribute('href');
      if (!targetId || targetId === '#') return;

      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;

      e.preventDefault();

      const mobileNav = document.getElementById('mobileNav');
      const mobileMenuBtn = document.getElementById('mobileMenuBtn');
      if (mobileNav && mobileNav.classList.contains('is-open')) {
        mobileNav.classList.remove('is-open');
        mobileMenuBtn?.setAttribute('aria-expanded', 'false');
      }

      if (window.__lenis) {
        window.__lenis.scrollTo(targetEl, {
          offset: -85,
          duration: 1.15,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
        });
      } else {
        const headerOffset = 85;
        const elementPosition = targetEl.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({
          top: elementPosition - headerOffset,
          behavior: 'smooth'
        });
      }
    });
  });

  /* -----------------------------------------------------------
   * 2. HERO SLIDER & SEÇÃO NOSSA CASA — Transição suave automática em loop
   * ----------------------------------------------------------- */
  function initCrossfadeLoop(selector, intervalMs) {
    const items = document.querySelectorAll(selector);
    if (items.length <= 1) return;
    let idx = 0;
    setInterval(() => {
      items[idx].classList.remove('is-active');
      idx = (idx + 1) % items.length;
      items[idx].classList.add('is-active');
    }, intervalMs);
  }

  initCrossfadeLoop('#heroSlider .hero-slide', 5200);
  initCrossfadeLoop('#houseLoopSlider .house-loop-slide', 4800);

  /* -----------------------------------------------------------
   * 3. EFEITO REVEAL SUAVE AO ESCROLAR (IntersectionObserver)
   * ----------------------------------------------------------- */
  const revealElements = document.querySelectorAll('.reveal-up');

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          }
        });
      },
      {
        threshold: 0.12,
        rootMargin: '0px 0px -30px 0px'
      }
    );

    revealElements.forEach((el) => revealObserver.observe(el));
  } else {
    revealElements.forEach((el) => el.classList.add('is-visible'));
  }

  /* -----------------------------------------------------------
   * 4. SEÇÃO ESTAMOS CONTRATANDO
   * ----------------------------------------------------------- */
  const toggleJobsBtn = document.getElementById('toggleJobsBtn');
  const jobsFormWrapper = document.getElementById('jobsFormWrapper');
  const roleSelect = document.getElementById('roleSelect');
  const otherRoleGroup = document.getElementById('otherRoleGroup');
  const otherRoleInput = document.getElementById('otherRole');
  const resumeFile = document.getElementById('resumeFile');
  const fileNameDisplay = document.getElementById('fileNameDisplay');
  const phoneInput = document.getElementById('phone');
  const careerForm = document.getElementById('careerForm');
  const submitCareerBtn = document.getElementById('submitCareerBtn');
  const formFeedback = document.getElementById('formFeedback');
  const careerSuccessScreen = document.getElementById('careerSuccessScreen');
  const successProtocol = document.getElementById('successProtocol');
  const successName = document.getElementById('successName');
  const successRole = document.getElementById('successRole');
  const successWhatsAppBtn = document.getElementById('successWhatsAppBtn');
  const resetCareerFormBtn = document.getElementById('resetCareerFormBtn');

  // Elementos do Modal Popup de Sucesso (Discreto e Pontual)
  const careerSuccessModal = document.getElementById('careerSuccessModal');
  const closeSuccessModalBtn = document.getElementById('closeSuccessModalBtn');
  const confirmSuccessBtn = document.getElementById('confirmSuccessBtn') || document.getElementById('confirmRestartBtn');
  const modalProtocol = document.getElementById('modalProtocol');

  // Expansão do formulário com trava anti-double-click
  let isToggling = false;
  if (toggleJobsBtn && jobsFormWrapper) {
    toggleJobsBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (isToggling) return;

      isToggling = true;
      toggleJobsBtn.classList.add('is-busy');

      const willOpen = !jobsFormWrapper.classList.contains('is-open');
      jobsFormWrapper.classList.toggle('is-open', willOpen);
      toggleJobsBtn.setAttribute('aria-expanded', String(willOpen));
      jobsFormWrapper.setAttribute('aria-hidden', String(!willOpen));

      const btnLabel = toggleJobsBtn.querySelector('span');
      if (btnLabel) {
        btnLabel.textContent = willOpen ? 'Fechar Formulário' : 'Enviar Currículo';
      }

      if (willOpen) {
        setTimeout(() => {
          if (window.__lenis) {
            window.__lenis.scrollTo(jobsFormWrapper, { offset: -90, duration: 1.0 });
          } else {
            jobsFormWrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }, 160);
      }

      setTimeout(() => {
        isToggling = false;
        toggleJobsBtn.classList.remove('is-busy');
      }, 650);
    });
  }

  // Campo extra para "Outro" no Cargo de Interesse
  if (roleSelect && otherRoleGroup && otherRoleInput) {
    roleSelect.addEventListener('change', () => {
      if (roleSelect.value === 'Outro') {
        otherRoleGroup.classList.remove('is-hidden');
        otherRoleInput.setAttribute('required', 'required');
      } else {
        otherRoleGroup.classList.add('is-hidden');
        otherRoleInput.removeAttribute('required');
        otherRoleInput.value = '';
      }
    });
  }

  // Máscara suave de telefone (11 9 1234-5678)
  if (phoneInput) {
    phoneInput.addEventListener('input', (e) => {
      let digits = e.target.value.replace(/\D/g, '').slice(0, 11);
      if (digits.length > 7) {
        e.target.value = `${digits.slice(0, 2)} ${digits.slice(2, 3)} ${digits.slice(3, 7)}-${digits.slice(7)}`;
      } else if (digits.length > 3) {
        e.target.value = `${digits.slice(0, 2)} ${digits.slice(2, 3)} ${digits.slice(3)}`;
      } else if (digits.length > 2) {
        e.target.value = `${digits.slice(0, 2)} ${digits.slice(2)}`;
      } else {
        e.target.value = digits;
      }
    });
  }

  /* -----------------------------------------------------------
   * VALIDAÇÃO COMPLETA DOS INPUTS DO FORMULÁRIO DE CURRÍCULO
   * ----------------------------------------------------------- */
  function markFieldInvalid(inputEl, groupId, msg) {
    if (inputEl) {
      inputEl.classList.add('is-invalid');
      inputEl.setAttribute('aria-invalid', 'true');
    }
    const grp = document.getElementById(groupId);
    if (grp) {
      grp.classList.add('has-error');
      if (msg) {
        const errSpan = grp.querySelector('.field-error-msg');
        if (errSpan) errSpan.textContent = msg;
      }
    }
  }

  function markFieldValid(inputEl, groupId) {
    if (inputEl) {
      inputEl.classList.remove('is-invalid');
      inputEl.removeAttribute('aria-invalid');
    }
    const grp = document.getElementById(groupId);
    if (grp) {
      grp.classList.remove('has-error');
    }
  }

  const CLIENT_INJECTION_PATTERNS = [
    /<\s*\/?\s*(?:script|iframe|object|embed|svg|math|style|link|meta|base|form)\b/i,
    /(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/i,
    /\bon[a-z]{2,20}\s*=/i,
    /\b(?:union\s+(?:all\s+)?select|drop\s+table|insert\s+into|delete\s+from|alter\s+table|pg_sleep|information_schema)\b/i
  ];

  function hasClientInjection(str) {
    if (typeof str !== 'string' || !str) return false;
    return CLIENT_INJECTION_PATTERNS.some((re) => re.test(str)) || /[<>]/.test(str);
  }

  const SAFE_NAME_CLIENT_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ\s.'-]{2,100}$/;
  const SAFE_LOCATION_CLIENT_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9\s.,'()-]{2,60}$/;

  // Limpeza de erros em tempo real ao digitar ou interagir
  ['fullName', 'phone', 'city', 'neighborhood', 'otherRole', 'message'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => {
        markFieldValid(el, id === 'otherRole' ? 'otherRoleGroup' : `group-${id}`);
      });
      el.addEventListener('blur', () => {
        if (!el.value.trim() && el.hasAttribute('required')) {
          markFieldInvalid(el, id === 'otherRole' ? 'otherRoleGroup' : `group-${id}`, 'Este campo é obrigatório.');
        }
      });
    }
  });

  if (roleSelect) {
    roleSelect.addEventListener('change', () => {
      markFieldValid(roleSelect, 'group-role');
    });
  }

  if (careerForm) {
    careerForm.querySelectorAll('input[name="gender"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        const genderGrp = document.getElementById('radioGroupGender');
        if (genderGrp) genderGrp.classList.remove('is-invalid');
        const grp = document.getElementById('group-gender');
        if (grp) grp.classList.remove('has-error');
      });
    });

    careerForm.querySelectorAll('input[name="ageRange"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        const ageGrp = document.getElementById('radioGroupAge');
        if (ageGrp) ageGrp.classList.remove('is-invalid');
        const grp = document.getElementById('group-ageRange');
        if (grp) grp.classList.remove('has-error');
      });
    });
  }

  function validateAllCareerInputs() {
    let isValid = true;
    let firstInvalid = null;

    // 1. Nome Completo (mínimo 3 letras, sem tags ou comandos)
    const nameEl = document.getElementById('fullName');
    if (nameEl) {
      const val = nameEl.value.trim();
      if (!val || val.length < 3 || !SAFE_NAME_CLIENT_RE.test(val) || hasClientInjection(val)) {
        markFieldInvalid(nameEl, 'group-fullName', 'Informe um nome válido (apenas letras e espaços, mín. 3 caracteres).');
        if (!firstInvalid) firstInvalid = nameEl;
        isValid = false;
      } else {
        markFieldValid(nameEl, 'group-fullName');
      }
    }

    // 2. Telefone (10 ou 11 dígitos)
    const phoneEl = document.getElementById('phone');
    if (phoneEl) {
      const digits = phoneEl.value.replace(/\D/g, '');
      if (!digits || digits.length < 10 || digits.length > 11) {
        markFieldInvalid(phoneEl, 'group-phone', 'Informe um telefone válido com DDD (ex: 11 9 1234-5678).');
        if (!firstInvalid) firstInvalid = phoneEl;
        isValid = false;
      } else {
        markFieldValid(phoneEl, 'group-phone');
      }
    }

    // 3. Sexo
    const genderChecked = careerForm ? careerForm.querySelector('input[name="gender"]:checked') : null;
    const genderBox = document.getElementById('radioGroupGender');
    if (!genderChecked) {
      if (genderBox) genderBox.classList.add('is-invalid');
      const grp = document.getElementById('group-gender');
      if (grp) grp.classList.add('has-error');
      if (!firstInvalid) firstInvalid = genderBox || grp;
      isValid = false;
    } else {
      if (genderBox) genderBox.classList.remove('is-invalid');
      const grp = document.getElementById('group-gender');
      if (grp) grp.classList.remove('has-error');
    }

    // 4. Faixa Etária
    const ageChecked = careerForm ? careerForm.querySelector('input[name="ageRange"]:checked') : null;
    const ageBox = document.getElementById('radioGroupAge');
    if (!ageChecked) {
      if (ageBox) ageBox.classList.add('is-invalid');
      const grp = document.getElementById('group-ageRange');
      if (grp) grp.classList.add('has-error');
      if (!firstInvalid) firstInvalid = ageBox || grp;
      isValid = false;
    } else {
      if (ageBox) ageBox.classList.remove('is-invalid');
      const grp = document.getElementById('group-ageRange');
      if (grp) grp.classList.remove('has-error');
    }

    // 5. Cidade
    const cityEl = document.getElementById('city');
    if (cityEl) {
      const cityVal = cityEl.value.trim();
      if (!cityVal || !SAFE_LOCATION_CLIENT_RE.test(cityVal) || hasClientInjection(cityVal)) {
        markFieldInvalid(cityEl, 'group-city', 'Informe uma cidade válida (sem símbolos especiais).');
        if (!firstInvalid) firstInvalid = cityEl;
        isValid = false;
      } else {
        markFieldValid(cityEl, 'group-city');
      }
    }

    // 6. Bairro
    const neighEl = document.getElementById('neighborhood');
    if (neighEl) {
      const neighVal = neighEl.value.trim();
      if (!neighVal || !SAFE_LOCATION_CLIENT_RE.test(neighVal) || hasClientInjection(neighVal)) {
        markFieldInvalid(neighEl, 'group-neighborhood', 'Informe um bairro válido (sem símbolos especiais).');
        if (!firstInvalid) firstInvalid = neighEl;
        isValid = false;
      } else {
        markFieldValid(neighEl, 'group-neighborhood');
      }
    }

    // 7. Cargo
    if (roleSelect) {
      if (!roleSelect.value) {
        markFieldInvalid(roleSelect, 'group-role', 'Selecione o cargo pretendido.');
        if (!firstInvalid) firstInvalid = roleSelect;
        isValid = false;
      } else {
        markFieldValid(roleSelect, 'group-role');
        if (roleSelect.value === 'Outro' && otherRoleInput) {
          const otherVal = otherRoleInput.value.trim();
          if (!otherVal || !SAFE_LOCATION_CLIENT_RE.test(otherVal) || hasClientInjection(otherVal)) {
            markFieldInvalid(otherRoleInput, 'otherRoleGroup', 'Informe um cargo válido (sem símbolos especiais).');
            if (!firstInvalid) firstInvalid = otherRoleInput;
            isValid = false;
          } else {
            markFieldValid(otherRoleInput, 'otherRoleGroup');
          }
        }
      }
    }

    // 7.5 Mensagem opcional (bloqueia tags HTML ou payloads maliciosos)
    const msgEl = document.getElementById('message');
    if (msgEl && msgEl.value.trim()) {
      if (hasClientInjection(msgEl.value)) {
        markFieldInvalid(msgEl, 'group-message', 'Remova tags HTML, símbolos < > ou comandos não permitidos.');
        if (!firstInvalid) firstInvalid = msgEl;
        isValid = false;
      } else {
        markFieldValid(msgEl, 'group-message');
      }
    }

    // 8. Arquivo de Currículo (OBRIGATÓRIO - máx. 5MB)
    const fileBox = resumeFile?.closest('.file-upload-box');
    const grpFile = document.getElementById('group-resumeFile');
    const selectedFile = resumeFile?.files?.[0];

    if (!selectedFile) {
      if (fileBox) fileBox.classList.add('is-invalid');
      if (grpFile) {
        grpFile.classList.add('has-error');
        const errSpan = grpFile.querySelector('.field-error-msg');
        if (errSpan) errSpan.textContent = 'Por favor, anexe o arquivo do seu currículo.';
      }
      if (!firstInvalid) firstInvalid = fileBox || grpFile;
      isValid = false;
    } else {
      const maxBytes = 5 * 1024 * 1024;
      if (selectedFile.size > maxBytes) {
        if (fileBox) fileBox.classList.add('is-invalid');
        if (grpFile) {
          grpFile.classList.add('has-error');
          const errSpan = grpFile.querySelector('.field-error-msg');
          if (errSpan) errSpan.textContent = 'O arquivo selecionado excede o limite máximo de 5MB.';
        }
        if (!firstInvalid) firstInvalid = fileBox || grpFile;
        isValid = false;
      } else {
        if (fileBox) fileBox.classList.remove('is-invalid');
        if (grpFile) grpFile.classList.remove('has-error');
      }
    }

    if (!isValid && firstInvalid) {
      firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (firstInvalid.focus && typeof firstInvalid.focus === 'function') {
        firstInvalid.focus();
      }
    }

    return isValid;
  }

  // Validação de arquivo (máx. 5MB)
  if (resumeFile && fileNameDisplay) {
    resumeFile.addEventListener('change', () => {
      const file = resumeFile.files && resumeFile.files[0];
      const fileBox = resumeFile.closest('.file-upload-box');
      const grp = document.getElementById('group-resumeFile');

      if (!file) {
        fileNameDisplay.textContent = 'Nenhum arquivo escolhido';
        if (fileBox) fileBox.classList.remove('is-invalid');
        if (grp) grp.classList.remove('has-error');
        return;
      }

      const maxBytes = 5 * 1024 * 1024;
      if (file.size > maxBytes) {
        resumeFile.value = '';
        fileNameDisplay.textContent = 'Arquivo excede 5MB (escolha outro)';
        if (fileBox) fileBox.classList.add('is-invalid');
        if (grp) grp.classList.add('has-error');
        if (formFeedback) {
          formFeedback.className = 'form-feedback is-error';
          formFeedback.textContent = 'O currículo anexado deve ter no máximo 5MB.';
        }
        return;
      }

      if (fileBox) fileBox.classList.remove('is-invalid');
      if (grp) grp.classList.remove('has-error');
      fileNameDisplay.textContent = file.name;
      if (formFeedback) {
        formFeedback.className = 'form-feedback';
        formFeedback.textContent = '';
      }
    });
  }

  // Conversão de arquivo em Base64
  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(file);
    });
  }

  // Envio seguro através do endpoint serverless (/api/curriculos)
  async function submitPayloadWithFailover(payload) {
    let res;
    try {
      res = await fetch('/api/curriculos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (netErr) {
      // Falha inicial de rede ou rota local inexistente
    }

    // Se estiver rodando em ambiente local de desenvolvimento (ex: localhost:3000 com servidor estático)
    // e o endpoint retornar 404 ou falhar, realiza failover transparente para o endpoint oficial de produção
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if ((!res || res.status === 404) && isLocal) {
      try {
        res = await fetch('https://www.bohogastromusic.com.br/api/curriculos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } catch (failoverErr) {
        try {
          res = await fetch('https://bohoburguerjundiai.vercel.app/api/curriculos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        } catch (subErr) {
          // ignore
        }
      }
    }

    if (!res) {
      throw new Error('Falha de conexão com o servidor. Verifique sua conexão com a internet e tente novamente.');
    }

    const data = await res.json().catch(() => ({}));

    if (res.status === 429) {
      throw new Error(data.message || 'Muitas tentativas recentes. Aguarde alguns minutos antes de tentar novamente.');
    }

    if (!res.ok) {
      throw new Error(data.message || 'Não foi possível registrar seu currículo no momento. Tente novamente.');
    }

    return data;
  }

  // Envio do formulário com proteção estrita contra Double-Click
  let isSubmitting = false;
  let lastSubmitTime = 0;

  if (careerForm && submitCareerBtn) {
    careerForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Bloqueio rigoroso contra Double-Click
      const now = Date.now();
      if (isSubmitting || submitCareerBtn.disabled || (now - lastSubmitTime < 5000)) {
        return;
      }

      // Validação abrangente de todos os campos
      if (!validateAllCareerInputs()) {
        if (formFeedback) {
          formFeedback.className = 'form-feedback is-error';
          formFeedback.textContent = 'Por favor, corrija os campos destacados em vermelho acima antes de enviar.';
        }
        return;
      }

      // Ativa trava de envio imediatamente
      isSubmitting = true;
      lastSubmitTime = now;
      submitCareerBtn.disabled = true;
      submitCareerBtn.classList.add('is-busy');
      submitCareerBtn.textContent = 'Registrando currículo...';

      if (formFeedback) {
        formFeedback.className = 'form-feedback';
        formFeedback.textContent = '';
      }

      try {
        const fullName = document.getElementById('fullName')?.value.trim() || '';
        const phone = document.getElementById('phone')?.value.trim() || '';
        const gender = careerForm.querySelector('input[name="gender"]:checked')?.value || '';
        const ageRange = careerForm.querySelector('input[name="ageRange"]:checked')?.value || '';
        const city = document.getElementById('city')?.value.trim() || '';
        const neighborhood = document.getElementById('neighborhood')?.value.trim() || '';
        const selectedRole = roleSelect?.value || '';
        const finalRole =
          selectedRole === 'Outro'
            ? `Outro (${otherRoleInput?.value.trim() || 'Não especificado'})`
            : selectedRole;
        const message = document.getElementById('message')?.value.trim() || '';
        const file = resumeFile?.files?.[0] || null;

        let fileBase64 = null;
        if (file) {
          fileBase64 = await fileToBase64(file);
        }

        const payload = {
          website_url: document.getElementById('careerWebsiteUrl')?.value || '',
          fullName,
          phone,
          gender,
          ageRange,
          city,
          neighborhood,
          role: finalRole,
          message,
          fileBase64,
          fileName: file ? file.name : null,
          fileType: file ? file.type : null
        };

        const result = await submitPayloadWithFailover(payload);

        // Exibir modal de sucesso discreto e pontual
        const randomNum = Math.floor(1000 + Math.random() * 9000);
        const protocolNumber = `#BOSS-${Date.now().toString().slice(-4)}${randomNum}`;

        if (modalProtocol) modalProtocol.textContent = protocolNumber;

        // Abre o popup modal discreto
        if (careerSuccessModal) {
          careerSuccessModal.classList.remove('is-hidden');
          document.documentElement.classList.add('has-site-modal');
          document.body.classList.add('has-site-modal');
          if (window.__lenis) window.__lenis.stop();
          document.querySelectorAll('#app-header, header.site-header, main, footer, #app-footer, .mobile-liquid-nav').forEach((el) => {
            el.setAttribute('inert', '');
          });

          const goToHome = (btnEvt) => {
            if (btnEvt && btnEvt.preventDefault) btnEvt.preventDefault();
            careerSuccessModal.classList.add('is-hidden');
            document.documentElement.classList.remove('has-site-modal');
            document.body.classList.remove('has-site-modal');
            if (window.__lenis) window.__lenis.start();
            document.querySelectorAll('#app-header, header.site-header, main, footer, #app-footer, .mobile-liquid-nav').forEach((el) => {
              el.removeAttribute('inert');
            });
            window.location.href = '/';
          };

          if (confirmSuccessBtn) {
            confirmSuccessBtn.onclick = goToHome;
          }

          if (closeSuccessModalBtn) {
            closeSuccessModalBtn.onclick = goToHome;
          }

          careerSuccessModal.onclick = (e) => {
            if (e.target === careerSuccessModal) {
              goToHome(e);
            }
          };
        }

      } catch (err) {
        console.error('Erro ao enviar currículo:', err);
        if (formFeedback) {
          formFeedback.className = 'form-feedback is-error';
          formFeedback.textContent = err.message || 'Erro ao processar envio. Tente novamente.';
        }
      } finally {
        isSubmitting = false;
        submitCareerBtn.disabled = false;
        submitCareerBtn.classList.remove('is-busy');
        submitCareerBtn.textContent = 'Enviar Currículo';
      }
    });
  }

  // Botão para resetar e enviar outro currículo
  if (resetCareerFormBtn && careerForm && careerSuccessScreen) {
    resetCareerFormBtn.addEventListener('click', () => {
      careerForm.reset();
      if (fileNameDisplay) fileNameDisplay.textContent = 'Nenhum arquivo escolhido';
      if (otherRoleGroup) otherRoleGroup.classList.add('is-hidden');
      if (formFeedback) {
        formFeedback.className = 'form-feedback';
        formFeedback.textContent = '';
      }
      careerSuccessScreen.classList.add('is-hidden');
      careerForm.classList.remove('is-hidden');
    });
  }

  /* -----------------------------------------------------------
   * 5. ROLAGEM SUAVE PARA ÂNCORAS (ex: Botão "Visitar" -> #onde-estamos)
   * ----------------------------------------------------------- */
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const targetId = anchor.getAttribute('href');
      if (!targetId || targetId === '#') return;
      const targetEl = document.querySelector(targetId);
      if (targetEl) {
        e.preventDefault();
        if (window.__lenis) {
          window.__lenis.scrollTo(targetEl, { offset: -20, duration: 1.1 });
        } else {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });
  });

  /* -----------------------------------------------------------
   * 6. PÁGINA GALERIA (Integração Instagram + Filtros + Lightbox)
   * ----------------------------------------------------------- */
  const igFeedGrid = document.getElementById('igFeedGrid');
  const igFilterBtns = document.querySelectorAll('.ig-filter-btn');
  const igLightbox = document.getElementById('igLightbox');
  const igLightboxImg = document.getElementById('igLightboxImg');
  const igLightboxLink = document.getElementById('igLightboxLink');
  const igLightboxClose = document.getElementById('igLightboxClose');
  const igLightboxPrev = document.getElementById('igLightboxPrev');
  const igLightboxNext = document.getElementById('igLightboxNext');

  if (igFeedGrid) {
    let activeTiles = () => Array.from(igFeedGrid.querySelectorAll('.ig-post-tile:not(.is-filtered-out)'));
    let currentLightboxIndex = 0;

    const openLightboxAt = (idx) => {
      const tiles = activeTiles();
      if (!tiles.length || !igLightbox || !igLightboxImg) return;
      currentLightboxIndex = (idx + tiles.length) % tiles.length;
      const tile = tiles[currentLightboxIndex];
      const src = tile.getAttribute('data-src') || tile.querySelector('img')?.src || '';
      const permalink = tile.getAttribute('data-permalink') || 'https://www.instagram.com/bohogastromusic/';
      igLightboxImg.src = src;
      if (igLightboxLink) igLightboxLink.href = permalink;
      igLightbox.classList.remove('is-hidden');
      document.body.style.overflow = 'hidden';
    };

    const closeLightbox = () => {
      if (!igLightbox) return;
      igLightbox.classList.add('is-hidden');
      document.body.style.overflow = '';
    };

    const bindTileClicks = () => {
      igFeedGrid.querySelectorAll('.ig-post-tile').forEach((tile) => {
        tile.onclick = () => {
          const tiles = activeTiles();
          const idx = tiles.indexOf(tile);
          openLightboxAt(idx >= 0 ? idx : 0);
        };
      });
    };

    bindTileClicks();

    // Filtros por categoria
    igFilterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.getAttribute('data-filter') || 'all';
        igFilterBtns.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');

        igFeedGrid.querySelectorAll('.ig-post-tile').forEach((tile) => {
          const cat = tile.getAttribute('data-category') || 'all';
          if (filter === 'all' || cat === filter) {
            tile.classList.remove('is-filtered-out');
          } else {
            tile.classList.add('is-filtered-out');
          }
        });
      });
    });

    if (igLightboxClose) igLightboxClose.addEventListener('click', closeLightbox);
    if (igLightboxPrev) igLightboxPrev.addEventListener('click', () => openLightboxAt(currentLightboxIndex - 1));
    if (igLightboxNext) igLightboxNext.addEventListener('click', () => openLightboxAt(currentLightboxIndex + 1));

    if (igLightbox) {
      igLightbox.addEventListener('click', (e) => {
        if (e.target === igLightbox) closeLightbox();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (!igLightbox || igLightbox.classList.contains('is-hidden')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') openLightboxAt(currentLightboxIndex - 1);
      if (e.key === 'ArrowRight') openLightboxAt(currentLightboxIndex + 1);
    });

    // Sincronização opcional automática via DOM seguro (sem innerHTML dinâmico)
    fetch('/api/instagram')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || !data.live || !Array.isArray(data.items) || !data.items.length) return;
        const moreTile = igFeedGrid.querySelector('.ig-more-tile');
        igFeedGrid.replaceChildren();

        data.items.forEach((item, i) => {
          try {
            const srcUrl = new URL(item.src);
            const linkUrl = new URL(item.permalink || 'https://www.instagram.com/bohogastromusic/');
            if (srcUrl.protocol !== 'https:' || linkUrl.protocol !== 'https:') return;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ig-post-tile';
            btn.setAttribute('data-category', 'all');
            btn.setAttribute('data-src', srcUrl.href);
            btn.setAttribute('data-permalink', linkUrl.href);
            btn.setAttribute('aria-label', `Abrir foto ${i + 1} do Instagram`);

            const img = document.createElement('img');
            img.src = srcUrl.href;
            img.alt = 'Publicação @bohoburgerjundiai';
            img.loading = 'lazy';

            btn.appendChild(img);
            igFeedGrid.appendChild(btn);
          } catch (_) {}
        });

        if (moreTile) igFeedGrid.appendChild(moreTile);
        bindTileClicks();
      })
      .catch(() => {});
  }

  /* -----------------------------------------------------------
   * 7. PÁGINA ENVIAR FEEDBACK (Área do Cliente)
   * ----------------------------------------------------------- */
  const feedbackForm = document.getElementById('feedbackForm');
  const submitFeedbackBtn = document.getElementById('submitFeedbackBtn');
  const feedbackFormAlert = document.getElementById('feedbackFormAlert');
  const fbPhoneInput = document.getElementById('fbPhone');
  const starRatingPicker = document.getElementById('starRatingPicker');
  const fbStarsInput = document.getElementById('fbStarsInput');
  const starRatingLabel = document.getElementById('starRatingLabel');
  const feedbackSuccessModal = document.getElementById('feedbackSuccessModal');
  const closeFeedbackModalBtn = document.getElementById('closeFeedbackModalBtn');
  const confirmFeedbackBtn = document.getElementById('confirmFeedbackBtn');
  const fbModalCode = document.getElementById('fbModalCode');

  if (fbPhoneInput) {
    fbPhoneInput.addEventListener('input', (e) => {
      let digits = e.target.value.replace(/\D/g, '').slice(0, 11);
      if (digits.length > 7) {
        e.target.value = `${digits.slice(0, 2)} ${digits.slice(2, 3)} ${digits.slice(3, 7)}-${digits.slice(7)}`;
      } else if (digits.length > 3) {
        e.target.value = `${digits.slice(0, 2)} ${digits.slice(2)}`;
      } else {
        e.target.value = digits;
      }
    });
  }

  function resetStarRating() {
    if (!fbStarsInput) return;
    fbStarsInput.value = '0';
    if (starRatingPicker) {
      starRatingPicker.querySelectorAll('.star-btn').forEach((b) => b.classList.remove('is-selected'));
    }
    if (starRatingLabel) {
      starRatingLabel.textContent = '0 de 5 estrelas';
    }
  }

  if (starRatingPicker && fbStarsInput) {
    const starBtns = Array.from(starRatingPicker.querySelectorAll('.star-btn'));
    starBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = parseInt(btn.getAttribute('data-value'), 10) || 0;
        fbStarsInput.value = String(val);
        starBtns.forEach((b) => {
          const bVal = parseInt(b.getAttribute('data-value'), 10) || 0;
          b.classList.toggle('is-selected', bVal <= val);
        });
        if (starRatingLabel) {
          starRatingLabel.textContent = `${val} de 5 estrela${val > 1 ? 's' : ''}`;
        }
        markFieldValid(starRatingPicker, 'group-fbStars');
      });
    });
  }

  async function submitFeedbackWithFailover(payload) {
    let res;
    try {
      res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (_) {}

    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if ((!res || res.status === 404) && isLocal) {
      try {
        res = await fetch('https://www.bohogastromusic.com.br/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } catch (_) {
        try {
          res = await fetch('https://bohoburguerjundiai.vercel.app/api/feedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        } catch (__) {}
      }
    }

    if (!res) {
      throw new Error('Falha de conexão com o servidor. Verifique sua internet e tente novamente.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      throw new Error(data.message || 'Não foi possível enviar seu feedback no momento. Tente novamente.');
    }
    return data;
  }

  // Limpeza de erros em tempo real no formulário de Feedback
  ['fbName', 'fbPhone', 'fbMessage'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => {
        markFieldValid(el, `group-${id}`);
      });
    }
  });

  let isSubmittingFb = false;
  let lastFbSubmitTime = 0;

  if (feedbackForm && submitFeedbackBtn) {
    feedbackForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const now = Date.now();
      if (isSubmittingFb || submitFeedbackBtn.disabled || (now - lastFbSubmitTime < 5000)) return;

      const fbName = document.getElementById('fbName');
      const fbMessage = document.getElementById('fbMessage');
      const fbType = document.getElementById('fbType');

      const nameVal = fbName?.value.trim() || '';
      const phoneVal = fbPhoneInput?.value.trim() || '';
      const phoneDigits = phoneVal.replace(/\D/g, '');
      const msgVal = fbMessage?.value.trim() || '';
      let valid = true;
      let firstInvalidFb = null;

      if (!nameVal || nameVal.length < 2 || !SAFE_NAME_CLIENT_RE.test(nameVal) || hasClientInjection(nameVal)) {
        valid = false;
        markFieldInvalid(fbName, 'group-fbName', 'Por favor, informe um nome válido (apenas letras e espaços).');
        if (!firstInvalidFb) firstInvalidFb = fbName;
      } else {
        markFieldValid(fbName, 'group-fbName');
      }

      if (phoneVal && (phoneDigits.length < 10 || phoneDigits.length > 11)) {
        valid = false;
        markFieldInvalid(fbPhoneInput, 'group-fbPhone', 'Caso informe o telefone, digite DDD + número válido (10 ou 11 dígitos).');
        if (!firstInvalidFb) firstInvalidFb = fbPhoneInput;
      } else {
        markFieldValid(fbPhoneInput, 'group-fbPhone');
      }

      const starsVal = parseInt(fbStarsInput?.value || '0', 10);
      if (!Number.isInteger(starsVal) || starsVal < 1 || starsVal > 5) {
        valid = false;
        markFieldInvalid(starRatingPicker, 'group-fbStars', 'Por favor, selecione uma avaliação de 1 a 5 estrelas.');
        if (!firstInvalidFb) firstInvalidFb = starRatingPicker?.querySelector('.star-btn');
      } else {
        markFieldValid(starRatingPicker, 'group-fbStars');
      }

      if (!msgVal || msgVal.length < 5 || hasClientInjection(msgVal)) {
        valid = false;
        const msgErr = hasClientInjection(msgVal)
          ? 'Remova tags HTML, símbolos < > ou comandos não permitidos.'
          : 'Por favor, escreva sua mensagem (mínimo de 5 caracteres).';
        markFieldInvalid(fbMessage, 'group-fbMessage', msgErr);
        if (!firstInvalidFb) firstInvalidFb = fbMessage;
      } else {
        markFieldValid(fbMessage, 'group-fbMessage');
      }

      if (!valid) {
        if (feedbackFormAlert) {
          feedbackFormAlert.className = 'form-feedback is-error';
          feedbackFormAlert.textContent = 'Por favor, corrija os campos destacados acima antes de enviar.';
        }
        if (firstInvalidFb && typeof firstInvalidFb.focus === 'function') {
          firstInvalidFb.focus();
        }
        return;
      }

      isSubmittingFb = true;
      lastFbSubmitTime = now;
      submitFeedbackBtn.disabled = true;
      submitFeedbackBtn.classList.add('is-busy');
      submitFeedbackBtn.textContent = 'Enviando feedback...';
      if (feedbackFormAlert) {
        feedbackFormAlert.className = 'form-feedback';
        feedbackFormAlert.textContent = '';
      }

      try {
        const result = await submitFeedbackWithFailover({
          website_url: document.getElementById('fbWebsiteUrl')?.value || '',
          nome: nameVal,
          contato: phoneVal,
          estrelasNum: starsVal,
          tipo: fbType?.value || 'Elogio',
          descricao: msgVal
        });
        resetStarRating();

        const code = result.codigo ? `#BOSS-${result.codigo}` : `#BOSS-${Math.floor(1000 + Math.random() * 9000)}`;
        if (fbModalCode) fbModalCode.textContent = code;

        if (feedbackSuccessModal) {
          feedbackSuccessModal.classList.remove('is-hidden');
          document.documentElement.classList.add('has-site-modal');
          document.body.classList.add('has-site-modal');
          if (window.__lenis) window.__lenis.stop();
          document.querySelectorAll('#app-header, header.site-header, main, footer, #app-footer, .mobile-liquid-nav').forEach((el) => {
            el.setAttribute('inert', '');
          });

          const goHomeFromFb = (ev) => {
            if (ev && ev.preventDefault) ev.preventDefault();
            feedbackSuccessModal.classList.add('is-hidden');
            document.documentElement.classList.remove('has-site-modal');
            document.body.classList.remove('has-site-modal');
            if (window.__lenis) window.__lenis.start();
            document.querySelectorAll('#app-header, header.site-header, main, footer, #app-footer, .mobile-liquid-nav').forEach((el) => {
              el.removeAttribute('inert');
            });
            window.location.href = '/';
          };

          if (confirmFeedbackBtn) confirmFeedbackBtn.onclick = goHomeFromFb;
          if (closeFeedbackModalBtn) closeFeedbackModalBtn.onclick = goHomeFromFb;
          feedbackSuccessModal.onclick = (ev) => {
            if (ev.target === feedbackSuccessModal) goHomeFromFb(ev);
          };
        }
      } catch (err) {
        if (feedbackFormAlert) {
          feedbackFormAlert.className = 'form-feedback is-error';
          feedbackFormAlert.textContent = err.message || 'Erro ao enviar feedback. Tente novamente.';
        }
      } finally {
        isSubmittingFb = false;
        submitFeedbackBtn.disabled = false;
        submitFeedbackBtn.classList.remove('is-busy');
        submitFeedbackBtn.textContent = 'Enviar Feedback';
      }
    });
  }

  /* -----------------------------------------------------------
   * 9. MODAL GLOBAL: NOME NA LISTA (Agenda / Header / Mobile)
   * ----------------------------------------------------------- */
  const GUESTLIST_EVENTS = [
    'Sexta — Samba & Brasa (17h–00h)',
    'Sábado — Pagode & Sunset (12h–00h)',
    'Domingo — Acústico BOHO (12h–20h)',
    'Outro evento / Data especial'
  ];

  function ensureGuestlistModal() {
    let modal = document.getElementById('guestlistModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'guestlistModal';
    modal.className = 'site-modal-overlay is-hidden';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'guestlistModalTitle');

    const card = document.createElement('div');
    card.className = 'site-modal-card guestlist-modal-card';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'site-modal-close';
    closeBtn.setAttribute('aria-label', 'Fechar modal');
    closeBtn.textContent = '×';

    const badge = document.createElement('span');
    badge.className = 'badge-pill';
    badge.textContent = 'Lista VIP';

    const title = document.createElement('h3');
    title.id = 'guestlistModalTitle';
    title.className = 'guestlist-modal-title';
    title.textContent = 'Nome na lista';

    const subtitle = document.createElement('p');
    subtitle.className = 'guestlist-modal-subtitle';
    subtitle.textContent = 'Preencha seus dados e escolha o evento para enviar seu nome para a lista da BOHO.';

    const form = document.createElement('form');
    form.id = 'guestlistForm';
    form.className = 'guestlist-form';
    form.noValidate = true;

    const createField = (id, labelText, inputEl) => {
      const group = document.createElement('div');
      group.className = 'form-group';
      const label = document.createElement('label');
      label.setAttribute('for', id);
      label.textContent = labelText;
      group.appendChild(label);
      group.appendChild(inputEl);
      return group;
    };

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.id = 'guestlistName';
    nameInput.name = 'nome';
    nameInput.placeholder = 'Seu nome completo';
    nameInput.required = true;

    const phoneInput = document.createElement('input');
    phoneInput.type = 'tel';
    phoneInput.id = 'guestlistPhone';
    phoneInput.name = 'telefone';
    phoneInput.placeholder = '(15) 99999-9999';
    phoneInput.required = true;

    const eventSelect = document.createElement('select');
    eventSelect.id = 'guestlistEvent';
    eventSelect.name = 'evento';
    eventSelect.required = true;

    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = 'Selecione um evento...';
    eventSelect.appendChild(defaultOpt);

    GUESTLIST_EVENTS.forEach((evName) => {
      const opt = document.createElement('option');
      opt.value = evName;
      opt.textContent = evName;
      eventSelect.appendChild(opt);
    });

    const alertBox = document.createElement('div');
    alertBox.id = 'guestlistAlert';
    alertBox.className = 'form-feedback';
    alertBox.setAttribute('aria-live', 'polite');

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'btn btn-primary btn-full';
    submitBtn.textContent = 'Enviar nome na lista';

    form.appendChild(createField('guestlistName', 'Nome', nameInput));
    form.appendChild(createField('guestlistPhone', 'Telefone / WhatsApp', phoneInput));
    form.appendChild(createField('guestlistEvent', 'Evento', eventSelect));
    form.appendChild(alertBox);
    form.appendChild(submitBtn);

    card.appendChild(closeBtn);
    card.appendChild(badge);
    card.appendChild(title);
    card.appendChild(subtitle);
    card.appendChild(form);
    modal.appendChild(card);
    document.body.appendChild(modal);

    const closeModal = () => {
      modal.classList.add('is-hidden');
      document.documentElement.classList.remove('has-site-modal');
      document.body.classList.remove('has-site-modal');
      if (window.__lenis) window.__lenis.start();
      document.querySelectorAll('#app-header, header.site-header, main, footer, #app-footer, .mobile-liquid-nav').forEach((el) => {
        el.removeAttribute('inert');
      });
    };

    closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (ev) => {
      if (ev.target === modal) closeModal();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && !modal.classList.contains('is-hidden')) {
        closeModal();
      }
    });

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const nome = nameInput.value.trim();
      const telefone = phoneInput.value.trim();
      const evento = eventSelect.value.trim();

      if (!nome || !telefone || !evento) {
        alertBox.className = 'form-feedback is-error';
        alertBox.textContent = 'Preencha nome, telefone e selecione um evento.';
        return;
      }

      alertBox.className = 'form-feedback is-success';
      alertBox.textContent = `Nome confirmado na lista para "${evento}"!`;
      form.reset();
      setTimeout(closeModal, 1400);
    });

    return modal;
  }

  document.addEventListener('click', (ev) => {
    const trigger = ev.target.closest('[data-open-guestlist-modal]');
    if (!trigger) return;
    ev.preventDefault();

    const modal = ensureGuestlistModal();
    const eventSelect = document.getElementById('guestlistEvent');
    const alertBox = document.getElementById('guestlistAlert');
    const preselectedEvent = trigger.getAttribute('data-event');
    if (eventSelect && preselectedEvent) {
      const hasOption = Array.from(eventSelect.options).some((o) => o.value === preselectedEvent);
      if (!hasOption) {
        const opt = document.createElement('option');
        opt.value = preselectedEvent;
        opt.textContent = preselectedEvent;
        eventSelect.appendChild(opt);
      }
      eventSelect.value = preselectedEvent;
    }
    if (alertBox) {
      alertBox.className = 'form-feedback';
      alertBox.textContent = '';
    }

    modal.classList.remove('is-hidden');
    document.documentElement.classList.add('has-site-modal');
    document.body.classList.add('has-site-modal');
    if (window.__lenis) window.__lenis.stop();
    document.querySelectorAll('#app-header, header.site-header, main, footer, #app-footer, .mobile-liquid-nav').forEach((el) => {
      el.setAttribute('inert', '');
    });
  });

  /* -----------------------------------------------------------
   * 10. HEADER DESKTOP: SOME AO DESCER, APARECE AO SUBIR
   * ----------------------------------------------------------- */
  let lastHeaderScrollY = window.scrollY || 0;
  window.addEventListener('scroll', () => {
    const header = document.getElementById('header') || document.querySelector('.site-header');
    if (!header) return;
    const currentY = window.scrollY || 0;
    if (currentY <= 40) {
      header.classList.remove('header-hidden');
    } else if (currentY > lastHeaderScrollY + 4) {
      header.classList.add('header-hidden');
    } else if (currentY < lastHeaderScrollY - 4) {
      header.classList.remove('header-hidden');
    }
    lastHeaderScrollY = currentY;
  }, { passive: true });

  /* -----------------------------------------------------------
   * 11. ABAS DA PÁGINA RESERVAS (Reservas / Nome / Lista)
   * ----------------------------------------------------------- */
  const tabReservasBtn = document.getElementById('tabReservasBtn');
  const tabNomeListaBtn = document.getElementById('tabNomeListaBtn');
  const reservaPublicForm = document.getElementById('reservaPublicForm');
  const nomeListaPanel = document.getElementById('nomeListaPanel');
  const nomeListaForm = document.getElementById('nomeListaForm');

  if (tabReservasBtn && tabNomeListaBtn && reservaPublicForm && nomeListaPanel) {
    const activateTab = (isGuestlist) => {
      tabReservasBtn.classList.toggle('btn-primary', !isGuestlist);
      tabReservasBtn.classList.toggle('btn-outline', isGuestlist);
      tabReservasBtn.setAttribute('aria-selected', String(!isGuestlist));

      tabNomeListaBtn.classList.toggle('btn-primary', isGuestlist);
      tabNomeListaBtn.classList.toggle('btn-outline', !isGuestlist);
      tabNomeListaBtn.setAttribute('aria-selected', String(isGuestlist));

      reservaPublicForm.hidden = isGuestlist;
      nomeListaPanel.hidden = !isGuestlist;
    };

    tabReservasBtn.addEventListener('click', () => activateTab(false));
    tabNomeListaBtn.addEventListener('click', () => activateTab(true));

    const params = new URLSearchParams(window.location.search);
    if (params.get('aba') === 'lista') {
      activateTab(true);
      const evParam = params.get('evento');
      const nlEvento = document.getElementById('nlEvento');
      if (nlEvento && evParam) {
        const hasOpt = Array.from(nlEvento.options).some((o) => o.value === evParam);
        if (!hasOpt) {
          const opt = document.createElement('option');
          opt.value = evParam;
          opt.textContent = evParam;
          nlEvento.appendChild(opt);
        }
        nlEvento.value = evParam;
      }
    }
  }

  if (nomeListaForm) {
    nomeListaForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const nome = (document.getElementById('nlNome')?.value || '').trim();
      const telefone = (document.getElementById('nlTelefone')?.value || '').trim();
      const evento = (document.getElementById('nlEvento')?.value || '').trim();
      const alertBox = document.getElementById('nlAlert');

      if (!nome || !telefone || !evento) {
        if (alertBox) {
          alertBox.className = 'form-feedback is-error';
          alertBox.textContent = 'Preencha nome, telefone e selecione um evento.';
        }
        return;
      }

      if (alertBox) {
        alertBox.className = 'form-feedback is-success';
        alertBox.textContent = `Nome confirmado na lista para "${evento}"!`;
      }
      nomeListaForm.reset();
    });
  }

  /* -----------------------------------------------------------
   * 12. PÁGINA CARDÁPIO: PROMOCIONAIS (Sex/Sáb/Dom) E CATEGORIAS
   * ----------------------------------------------------------- */
  const promoTabs = document.querySelectorAll('.cardapio-promo-tab');
  const promoPanels = document.querySelectorAll('[data-promo-panel]');
  if (promoTabs.length && promoPanels.length) {
    const setPromoDay = (day) => {
      promoTabs.forEach((btn) => {
        const active = btn.getAttribute('data-promo-day') === day;
        btn.classList.toggle('btn-primary', active);
        btn.classList.toggle('btn-outline', !active);
        btn.setAttribute('aria-selected', String(active));
      });
      promoPanels.forEach((panel) => {
        panel.hidden = panel.getAttribute('data-promo-panel') !== day;
      });
    };

    promoTabs.forEach((btn) => {
      btn.addEventListener('click', () => setPromoDay(btn.getAttribute('data-promo-day')));
    });

    const jsDay = new Date().getDay(); // 5=Sex, 6=Sáb, 0=Dom
    const initialDay = jsDay === 6 ? 'sabado' : jsDay === 0 ? 'domingo' : 'sexta';
    setPromoDay(initialDay);
  }

  const catBtns = document.querySelectorAll('.cardapio-cat-btn');
  const catItems = document.querySelectorAll('[data-cat-item]');
  const promoSubcats = document.getElementById('cardapioPromoSubcats');
  const promoSubBtns = document.querySelectorAll('.cardapio-promo-sub-btn');

  if (catBtns.length && catItems.length) {
    let activeCat = 'todos';
    let activePromoDay = 'sexta';

    const applyCardapioFilter = () => {
      if (promoSubcats) {
        promoSubcats.hidden = activeCat !== 'promocional';
      }
      catItems.forEach((item) => {
        const itemCat = item.getAttribute('data-cat-item');
        const matchesCat = activeCat === 'todos' || itemCat === activeCat;
        const matchesDay = activeCat !== 'promocional' || item.getAttribute('data-promo-day') === activePromoDay;
        item.hidden = !(matchesCat && matchesDay);
      });
    };

    catBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCat = btn.getAttribute('data-cat');
        catBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('btn-primary', active);
          b.classList.toggle('btn-outline', !active);
        });
        applyCardapioFilter();
      });
    });

    promoSubBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activePromoDay = btn.getAttribute('data-promo-day');
        promoSubBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('btn-primary', active);
          b.classList.toggle('btn-outline', !active);
        });
        applyCardapioFilter();
      });
    });
  }

  const cardapioGrid = document.getElementById('cardapioMenuGrid');
  if (cardapioGrid) {
    const ensureCardapioModal = () => {
      let modal = document.getElementById('cardapioItemModal');
      if (modal) return modal;

      modal = document.createElement('div');
      modal.id = 'cardapioItemModal';
      modal.className = 'site-modal-overlay is-hidden';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');

      const card = document.createElement('div');
      card.className = 'site-modal-card cardapio-modal-card';

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'site-modal-close';
      closeBtn.setAttribute('aria-label', 'Fechar modal');
      closeBtn.textContent = '×';

      const img = document.createElement('img');
      img.className = 'cardapio-modal-img';

      const body = document.createElement('div');
      body.className = 'cardapio-modal-body';

      const tag = document.createElement('span');
      tag.className = 'cardapio-item-tag';

      const title = document.createElement('h3');
      const desc = document.createElement('p');
      const price = document.createElement('strong');
      price.className = 'cardapio-item-price';

      const reserveBtn = document.createElement('a');
      reserveBtn.href = '/reservas';
      reserveBtn.className = 'btn btn-primary btn-full';
      reserveBtn.textContent = 'Fazer reserva';

      body.appendChild(tag);
      body.appendChild(title);
      body.appendChild(desc);
      body.appendChild(price);
      body.appendChild(reserveBtn);

      card.appendChild(closeBtn);
      card.appendChild(img);
      card.appendChild(body);
      modal.appendChild(card);
      document.body.appendChild(modal);

      const closeModal = () => {
        modal.classList.add('is-hidden');
        document.documentElement.classList.remove('has-site-modal');
        document.body.classList.remove('has-site-modal');
        if (window.__lenis) window.__lenis.start();
        document.querySelectorAll('#app-header, header.site-header, main, footer, #app-footer, .mobile-liquid-nav').forEach((el) => {
          el.removeAttribute('inert');
        });
      };

      closeBtn.addEventListener('click', closeModal);
      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) closeModal();
      });
      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && !modal.classList.contains('is-hidden')) closeModal();
      });

      return modal;
    };

    cardapioGrid.addEventListener('click', (ev) => {
      const card = ev.target.closest('.cardapio-item-card');
      if (!card) return;

      const modal = ensureCardapioModal();
      const img = modal.querySelector('.cardapio-modal-img');
      const tag = modal.querySelector('.cardapio-item-tag');
      const title = modal.querySelector('.cardapio-modal-body h3');
      const desc = modal.querySelector('.cardapio-modal-body p');
      const price = modal.querySelector('.cardapio-item-price');

      const srcImg = card.querySelector('img');
      if (srcImg && img) {
        img.src = srcImg.src;
        img.alt = srcImg.alt || '';
      }
      if (tag) tag.textContent = card.querySelector('.cardapio-item-tag')?.textContent || '';
      if (title) title.textContent = card.querySelector('h3')?.textContent || '';
      if (desc) desc.textContent = card.querySelector('p')?.textContent || '';
      if (price) price.textContent = card.querySelector('.cardapio-item-price')?.textContent || '';

      modal.classList.remove('is-hidden');
      document.documentElement.classList.add('has-site-modal');
      document.body.classList.add('has-site-modal');
      if (window.__lenis) window.__lenis.stop();
      document.querySelectorAll('#app-header, header.site-header, main, footer, #app-footer, .mobile-liquid-nav').forEach((el) => {
        el.setAttribute('inert', '');
      });
    });
  }

  /* -----------------------------------------------------------
   * 13. HOME: FILTRO EVENTOS / GASTRONOMIA (Sem inline onclick por CSP)
   * ----------------------------------------------------------- */
  const bohoTabBtns = document.querySelectorAll('[data-boho-tab]');
  const bohoEventosGrid = document.getElementById('boho-eventos');
  const bohoGastronomiaGrid = document.getElementById('boho-gastronomia');
  if (bohoTabBtns.length && bohoEventosGrid && bohoGastronomiaGrid) {
    bohoTabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-boho-tab');
        bohoEventosGrid.style.display = tab === 'eventos' ? 'grid' : 'none';
        bohoGastronomiaGrid.style.display = tab === 'gastronomia' ? 'grid' : 'none';
        bohoTabBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('btn-primary', active);
          b.classList.toggle('btn-outline', !active);
        });
      });
    });
  }

  /* -----------------------------------------------------------
   * 14. CLIQUE NAS IMAGENS DA GALERIA (Home e /galeria) -> INSTAGRAM
   * ----------------------------------------------------------- */
  document.addEventListener('click', (ev) => {
    const galleryTarget = ev.target.closest('#boho-eventos img, #boho-gastronomia img, .ig-post-tile');
    if (!galleryTarget) return;
    ev.preventDefault();
    ev.stopPropagation();
    window.open('https://www.instagram.com/bohogastromusic/', '_blank', 'noopener,noreferrer');
  }, true);
});
