import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';

function mostrarEstado(estado) {
  const conectado = estado.connected;

  let indicador = document.getElementById('servilink-network-status');

  if (!indicador) {
    indicador = document.createElement('div');
    indicador.id = 'servilink-network-status';

    Object.assign(indicador.style, {
      position: 'fixed',
      bottom: '16px',
      right: '16px',
      padding: '12px 16px',
      borderRadius: '12px',
      fontFamily: 'Arial, sans-serif',
      fontSize: '14px',
      fontWeight: 'bold',
      color: '#ffffff',
      zIndex: '99999',
      boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
    });

    document.body.appendChild(indicador);
  }

  indicador.style.backgroundColor = conectado ? '#15803d' : '#b91c1c';

  const tipo = estado.connectionType || 'unknown';
  const plataforma = Capacitor.isNativePlatform() ? 'Android' : 'Web';

  indicador.textContent = conectado
    ? `Con conexión (${tipo}) · ${plataforma}`
    : `Sin conexión · ${plataforma}`;

  console.log('ServiLink Network:', {
    conectado,
    tipo,
    plataforma
  });
}

async function iniciarMonitorDeRed() {
  try {
    // Consultar el estado inicial de la conexión.
    const estadoInicial = await Network.getStatus();
    mostrarEstado(estadoInicial);

    // Detectar cambios al activar o desactivar Wi-Fi o modo avión.
    await Network.addListener('networkStatusChange', mostrarEstado);

    console.log('ServiLink: monitor de red iniciado.');
  } catch (error) {
    console.error('ServiLink: no se pudo iniciar el monitor de red.', error);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarMonitorDeRed);
} else {
  iniciarMonitorDeRed();
}
