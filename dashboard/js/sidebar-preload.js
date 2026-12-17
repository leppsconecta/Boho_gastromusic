'use strict';

try {
  if (sessionStorage.getItem('boss_sidebar_expanded') === '1') {
    document.documentElement.classList.add('boss-sidebar-expanded');
  }
} catch {
  // ignora restrições de storage
}
