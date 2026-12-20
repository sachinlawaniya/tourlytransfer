// admin/bookings.php
import { html, type AdminContext } from "../context";
import { adminRequireAuth, adminRequirePermission } from "../auth";
import { getAllBookings, type Booking } from "../bookings-helper";
import { adminHead, sidebar, topbar } from "../layout";
import { e, htmlspecialchars, jsonEncode, numberFormat, phpEmpty } from "../php";

export default async function bookings(ctx: AdminContext): Promise<Response> {
  const guard = adminRequireAuth(ctx) ?? (await adminRequirePermission(ctx, "bookings"));
  if (guard) return guard;

  const list = await getAllBookings(ctx);
  const pageTitle = "Bookings Manager";

  const rows = phpEmpty(list)
    ? `
                <tr>
                  <td colspan="7" style="text-align: center; padding: 2.5rem; color: #86868b;">
                    No booking logs found in system.
                  </td>
                </tr>
`
    : list
        .map((b) => row(b))
        .join("");

  return html(`${adminHead(pageTitle)}<body>

<div class="tt-admin-shell">
  <!-- Sidebar -->
  ${await sidebar(ctx)}
  <!-- Main Content Area -->
  <main class="tt-main-area">
    ${topbar(pageTitle)}
    <div class="tt-content">
      <!-- Page Header -->
      <div class="tt-page-header">
        <div class="tt-page-title-box">
          <h1>Transfer Bookings & Telemetry</h1>
          <p>Complete directory of all customer transfer orders, route details, and payment statuses.</p>
        </div>
        <div>
          <button type="button" class="tt-btn tt-btn-gold" onclick="exportTableToCSV('tourlytransfer-bookings.csv')">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
            Export to CSV
          </button>
        </div>
      </div>

      <!-- Filter and Search Bar -->
      <div class="tt-filter-bar">
        <div class="tt-search-input-box">
          <svg class="tt-search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="tableSearch" class="tt-input" placeholder="Search by name, phone, email, route...">
        </div>

        <div style="display: flex; gap: 0.75rem; align-items: center;">
          <span style="font-size: 0.8rem; color: #86868b; font-weight: 500;">Filter Status:</span>
          <select id="statusFilter" class="tt-select" style="width: auto; min-width: 140px;">
            <option value="ALL">All Statuses (${list.length})</option>
            <option value="PAID">Paid Only</option>
            <option value="PENDING">Checkout / Pending</option>
            <option value="NEW">New Requests</option>
          </select>
        </div>
      </div>

      <!-- Main Bookings Card & Table -->
      <div class="tt-card">
        <div class="tt-table-wrapper">
          <table class="tt-table" id="dataTable">
            <thead>
              <tr>
                <th>Booking Ref / Date</th>
                <th>Passenger</th>
                <th>Journey Itinerary</th>
                <th>Vehicle & Service</th>
                <th>Amount</th>
                <th>Payment Status</th>
                <th class="no-export" style="text-align: right;">Action</th>
              </tr>
            </thead>
            <tbody>
${rows}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  </main>
</div>

<!-- =====================================================================
     BOOKING DETAILS MODAL
     ===================================================================== -->
<div class="tt-modal-backdrop" id="bookingModal">
  <div class="tt-modal-card">
    <div class="tt-modal-header">
      <div>
        <div style="font-size: 0.75rem; letter-spacing: 1.5px; text-transform: uppercase; color: #c9a35b; font-weight: 700;">TRANSFER SPECIFICATIONS</div>
        <h3 id="modalName" style="margin: 0; font-family: var(--tt-font-heading); font-size: 1.5rem; color: #fff;">Passenger Details</h3>
      </div>
      <button type="button" class="tt-modal-close" onclick="closeModal('bookingModal')" aria-label="Close modal">&times;</button>
    </div>
    
    <div class="tt-modal-body">
      <!-- Status & Price Banner -->
      <div style="background: #fbf8f2; border: 1px solid #e5e5ea; border-radius: 8px; padding: 1rem 1.25rem; display: flex; align-items: center; justify-content: space-between; margin-bottom: 1.5rem;">
        <div>
          <div style="font-size: 0.75rem; color: #86868b; text-transform: uppercase; font-weight: 600;">Fixed Price Quote</div>
          <div id="modalPrice" style="font-size: 1.75rem; font-weight: 700; color: #111820; font-family: var(--tt-font-heading);">&euro;0.00</div>
        </div>
        <div id="modalStatusBadge">
          <span class="tt-badge tt-badge-paid">Paid</span>
        </div>
      </div>

      <!-- 2-Column Specs Grid -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; margin-bottom: 1.5rem;">
        <div>
          <div style="font-size: 0.75rem; color: #86868b; font-weight: 600; text-transform: uppercase; margin-bottom: 4px;">Pickup Address</div>
          <div id="modalPickup" style="font-size: 0.9rem; font-weight: 500; color: #0f1319;">-</div>
        </div>
        <div>
          <div style="font-size: 0.75rem; color: #86868b; font-weight: 600; text-transform: uppercase; margin-bottom: 4px;">Drop-off Destination</div>
          <div id="modalDropoff" style="font-size: 0.9rem; font-weight: 500; color: #0f1319;">-</div>
        </div>
        <div>
          <div style="font-size: 0.75rem; color: #86868b; font-weight: 600; text-transform: uppercase; margin-bottom: 4px;">Date & Pickup Time</div>
          <div id="modalDateTime" style="font-size: 0.9rem; font-weight: 500; color: #0f1319;">-</div>
        </div>
        <div>
          <div style="font-size: 0.75rem; color: #86868b; font-weight: 600; text-transform: uppercase; margin-bottom: 4px;">Vehicle Class</div>
          <div id="modalVehicle" style="font-size: 0.9rem; font-weight: 500; color: #0f1319;">-</div>
        </div>
        <div>
          <div style="font-size: 0.75rem; color: #86868b; font-weight: 600; text-transform: uppercase; margin-bottom: 4px;">Contact Phone</div>
          <div id="modalPhone" style="font-size: 0.9rem; font-weight: 500; color: #0f1319;">-</div>
        </div>
        <div>
          <div style="font-size: 0.75rem; color: #86868b; font-weight: 600; text-transform: uppercase; margin-bottom: 4px;">Customer Email</div>
          <div id="modalEmail" style="font-size: 0.9rem; font-weight: 500; color: #0f1319;">-</div>
        </div>
      </div>

      <!-- Extra Journey Details -->
      <div style="border-top: 1px solid #e5e5ea; padding-top: 1rem;">
        <table style="width: 100%; font-size: 0.85rem; border-collapse: collapse;">
          <tr style="border-bottom: 1px solid #f0f0f4;"><td style="padding: 6px 0; color: #86868b; width: 35%;">Flight Number</td><td id="modalFlight" style="font-weight: 500; color: #111820;">None</td></tr>
          <tr style="border-bottom: 1px solid #f0f0f4;"><td style="padding: 6px 0; color: #86868b;">Passengers / Luggage</td><td id="modalCapacity" style="font-weight: 500; color: #111820;">-</td></tr>
          <tr style="border-bottom: 1px solid #f0f0f4;"><td style="padding: 6px 0; color: #86868b;">Baby / Child Seat</td><td id="modalChildSeat" style="font-weight: 500; color: #111820;">Not requested</td></tr>
          <tr style="border-bottom: 1px solid #f0f0f4;"><td style="padding: 6px 0; color: #86868b;">Special Luggage Notes</td><td id="modalNotes" style="font-weight: 500; color: #111820;">None</td></tr>
          <tr><td style="padding: 6px 0; color: #86868b;">Stripe Session ID</td><td id="modalSessionId" style="font-family: var(--tt-font-mono); font-size: 0.75rem; color: #6e6e73; word-break: break-all;">-</td></tr>
        </table>
      </div>
    </div>

    <div class="tt-modal-footer">
      <button type="button" class="tt-btn tt-btn-outline" onclick="closeModal('bookingModal')">Close Window</button>
      <a id="modalEmailLink" href="mailto:" class="tt-btn tt-btn-navy">Email Passenger</a>
      <a id="modalPhoneLink" href="tel:" class="tt-btn tt-btn-gold">Call Driver / Passenger</a>
    </div>
  </div>
</div>

<script src="assets/js/admin.js"></script>
<script>
function showBookingModal(b) {
  document.getElementById('modalName').textContent = b.name || 'Guest Passenger';
  document.getElementById('modalPrice').textContent = '€' + (Number(b.price || 0)).toFixed(2);
  document.getElementById('modalPickup').textContent = b.pickup || 'Vienna';
  document.getElementById('modalDropoff').textContent = b.dropoff || 'Destination';
  document.getElementById('modalDateTime').textContent = (b.date || 'TBD') + ' at ' + (b.time || 'TBD');
  document.getElementById('modalVehicle').textContent = (b.vehicle || 'Mercedes-Benz') + ' (' + (b.service || 'Transfer') + ')';
  document.getElementById('modalPhone').textContent = b.phone || 'Not provided';
  document.getElementById('modalEmail').textContent = b.email || 'Not provided';
  document.getElementById('modalFlight').textContent = b.flight ? b.flight : 'Not applicable / None';
  document.getElementById('modalCapacity').textContent = (b.passengers || '1-2') + ' Passengers, ' + (b.luggage || '1-2') + ' Luggage';
  
  let childSeatStr = 'Not requested';
  if (b.babySeat) {
    childSeatStr = 'Yes (Requested: ' + (b.childSeatDetails || 'Standard Seat') + ')';
  }
  document.getElementById('modalChildSeat').textContent = childSeatStr;
  document.getElementById('modalNotes').textContent = b.luggageNotes || 'None specified';
  document.getElementById('modalSessionId').textContent = b.session_id || 'Booking Request Only (No Stripe ID)';

  const statusBadge = document.getElementById('modalStatusBadge');
  if (b.status === 'PAID') {
    statusBadge.innerHTML = '<span class="tt-badge tt-badge-paid">&check; Paid via Stripe</span>';
  } else if (b.status === 'PENDING') {
    statusBadge.innerHTML = '<span class="tt-badge tt-badge-pending">&bull; Checkout Started</span>';
  } else {
    statusBadge.innerHTML = '<span class="tt-badge tt-badge-new">&bull; New Enquiry</span>';
  }

  // Links
  const emailLink = document.getElementById('modalEmailLink');
  if (b.email) {
    emailLink.href = 'mailto:' + encodeURIComponent(b.email) + '?subject=' + encodeURIComponent('Your TourlyTransfer Booking - ' + (b.date || ''));
    emailLink.style.display = 'inline-flex';
  } else {
    emailLink.style.display = 'none';
  }

  const phoneLink = document.getElementById('modalPhoneLink');
  if (b.phone) {
    phoneLink.href = 'tel:' + b.phone.replace(/[^0-9+]/g, '');
    phoneLink.style.display = 'inline-flex';
  } else {
    phoneLink.style.display = 'none';
  }

  openModal('bookingModal');
}

// Auto-open modal if highlight parameter passed
document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const highlightId = urlParams.get('highlight');
  if (highlightId) {
    const row = document.getElementById('row-' + highlightId);
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row.style.background = 'rgba(201, 163, 91, 0.15)';
      const btn = row.querySelector('button');
      if (btn) btn.click();
    }
  }
});
</script>
</body>
</html>
`);
}

function row(b: Booking): string {
  const when = b.date ? `${b.date} ${b.time}` : String(b.recorded_at).slice(0, 10);
  const status = b.status === "PAID"
    ? `<span class="tt-badge tt-badge-paid">&check; Paid (Stripe)</span>`
    : b.status === "PENDING"
      ? `<span class="tt-badge tt-badge-pending">&bull; Checkout</span>`
      : `<span class="tt-badge tt-badge-new">&bull; New Request</span>`;
  return `                  <tr data-status="${e(b.status)}" id="row-${e(b.id)}">
                    <td>
                      <div style="font-family: var(--tt-font-mono); font-size: 0.8rem; font-weight: 600; color: #0f1319;">
                        ${e(String(b.id).slice(0, 14))}...
                      </div>
                      <div style="font-size: 0.78rem; color: #86868b;">
                        ${e(when)}
                      </div>
                    </td>
                    <td>
                      <div style="font-weight: 600; color: #0f1319; font-size: 0.9rem;">${e(b.name)}</div>
                      <div style="font-size: 0.8rem; color: #4b5560;">${e(b.phone || "No phone provided")}</div>
                      ${b.email ? `                        <div style="font-size: 0.76rem; color: #86868b;">${e(b.email)}</div>\n` : ""}                    </td>
                    <td>
                      <div style="font-size: 0.85rem; color: #111820; max-width: 260px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${e(`${b.pickup} → ${b.dropoff}`)}">
                        <strong>From:</strong> ${e(b.pickup)}<br>
                        <strong>To:</strong> ${e(b.dropoff)}
                      </div>
                    </td>
                    <td>
                      <div style="font-weight: 500; font-size: 0.85rem; color: #0f1319;">${e(b.vehicle)}</div>
                      <div style="font-size: 0.78rem; color: #c9a35b;">${e(b.service)}</div>
                    </td>
                    <td>
                      <strong style="color: #0f1319; font-size: 1rem;">&euro;${numberFormat(b.price, 2)}</strong>
                    </td>
                    <td>
                      ${status}
                    </td>
                    <td class="no-export" style="text-align: right;">
                      <button 
                        type="button" 
                        class="tt-btn tt-btn-navy tt-btn-sm"
                        onclick="showBookingModal(${htmlspecialchars(jsonEncode(b))})"
                      >
                        Details &rarr;
                      </button>
                    </td>
                  </tr>
`;
}
