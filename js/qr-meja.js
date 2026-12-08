import { tableNumbers } from "./data.js";

const grid = document.querySelector("#tableQrGrid");

grid.innerHTML = tableNumbers.map(table => {
  const link = new URL("index.html?table=" + table, window.location.href).href;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=12&data=${encodeURIComponent(link)}`;

  return `
    <article class="table-qr-card">
      <div class="table-qr-card-heading">
        <p class="eyebrow">TABLE SERVICE</p>
        <h2>Table ${table}</h2>
      </div>
      <div class="table-qr-image">
        <img src="${qrUrl}" alt="QR Code untuk Table ${table}" loading="lazy">
      </div>
      <div class="table-qr-url">
        <span>URL meja</span>
        <a href="${link}" target="_blank" rel="noopener">${link}</a>
      </div>
      <a class="table-qr-open" href="${link}" target="_blank" rel="noopener">Buka Link Meja <span aria-hidden="true">→</span></a>
    </article>
  `;
}).join("");