// Global Variables
let brothers = [];
let bookings = [];
let transfers = [];
let nextFridays = [];

// Initialize App
document.addEventListener('DOMContentLoaded', async () => {
    console.log('تحميل النظام...');
    
    try {
        await loadBrothers();
        console.log('تم تحميل الإخوة:', brothers.length);
        
        await loadBookings();
        console.log('تم تحميل الحجوزات:', bookings.length);
        
        await loadTransfers();
        console.log('تم تحميل التنازلات:', transfers.length);
        
        await loadNextFridays();
        console.log('تم تحميل أيام الجمعة:', nextFridays.length);
        
        updateStatistics();
        populateBrotherSelects();
        setupEventListeners();
        
        // Set current month for reports
        const now = new Date();
        const reportMonth = document.getElementById('reportMonth');
        if (reportMonth) {
            reportMonth.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        }
        
        console.log('✅ تم تحميل النظام بنجاح!');
    } catch (error) {
        console.error('❌ خطأ في تحميل النظام:', error);
        showNotification('خطأ في تحميل النظام، الرجاء تحديث الصفحة', 'error');
    }
});

// Setup Event Listeners
function setupEventListeners() {
    document.getElementById('bookingForm').addEventListener('submit', handleBookingSubmit);
    document.getElementById('transferForm').addEventListener('submit', handleTransferSubmit);
    document.getElementById('fromBrotherSelect').addEventListener('change', loadBrotherBookings);
}

// Load Brothers from API
async function loadBrothers() {
    try {
        const response = await fetch('tables/brothers?limit=100');
        const data = await response.json();
        brothers = data.data.sort((a, b) => a.turn_order - b.turn_order);
    } catch (error) {
        console.error('Error loading brothers:', error);
        showNotification('خطأ في تحميل بيانات الإخوة', 'error');
    }
}

// Load Bookings from API
async function loadBookings() {
    try {
        const response = await fetch('tables/bookings?limit=1000&sort=-booking_date');
        const data = await response.json();
        bookings = data.data;
    } catch (error) {
        console.error('Error loading bookings:', error);
        showNotification('خطأ في تحميل الحجوزات', 'error');
    }
}

// Load Transfers from API
async function loadTransfers() {
    try {
        const response = await fetch('tables/transfers?limit=1000');
        const data = await response.json();
        transfers = data.data;
    } catch (error) {
        console.error('Error loading transfers:', error);
    }
}

// Calculate Next Fridays (14 weeks)
async function loadNextFridays() {
    nextFridays = [];
    const today = new Date();
    
    // Find next Friday
    let nextFriday = new Date(today);
    const daysUntilFriday = (5 - today.getDay() + 7) % 7 || 7;
    nextFriday.setDate(today.getDate() + daysUntilFriday);
    
    // Generate 14 Fridays (2 cycles of 7 weeks)
    for (let i = 0; i < 14; i++) {
        const friday = new Date(nextFriday);
        friday.setDate(nextFriday.getDate() + (i * 7));
        
        // Calculate week number in cycle (1-7)
        const weekInCycle = (i % 7) + 1;
        
        // Find the brother whose turn it is
        const expectedBrother = brothers.find(b => b.turn_order === weekInCycle);
        
        // Check if there's already a booking for this date
        const existingBooking = bookings.find(b => {
            const bookingDate = new Date(b.booking_date);
            return bookingDate.toDateString() === friday.toDateString();
        });
        
        nextFridays.push({
            date: friday,
            weekNumber: weekInCycle,
            expectedBrother: expectedBrother,
            booking: existingBooking || null,
            formatted: formatArabicDate(friday)
        });
    }
    
    renderNextFridays();
}

// Render Next Fridays
function renderNextFridays() {
    const container = document.getElementById('fridaysContainer');
    container.innerHTML = '';
    
    nextFridays.forEach((friday, index) => {
        const isBooked = friday.booking !== null;
        const isTransferred = friday.booking && friday.booking.is_transferred;
        
        let cardColor = 'bg-gray-50 border-gray-200';
        let statusIcon = 'fa-calendar-day';
        let statusText = 'متاح للحجز';
        let statusColor = 'text-gray-500';
        
        if (isBooked) {
            if (isTransferred) {
                cardColor = 'bg-orange-50 border-orange-300';
                statusIcon = 'fa-exchange-alt';
                statusText = 'محجوز (متنازل عنه)';
                statusColor = 'text-orange-600';
            } else {
                cardColor = 'bg-green-50 border-green-300';
                statusIcon = 'fa-check-circle';
                statusText = 'محجوز';
                statusColor = 'text-green-600';
            }
        } else {
            cardColor = 'bg-blue-50 border-blue-300';
            statusColor = 'text-blue-600';
        }
        
        const card = document.createElement('div');
        card.className = `${cardColor} border-2 rounded-xl p-5 card-hover`;
        card.innerHTML = `
            <div class="flex items-start justify-between mb-3">
                <div class="flex-1">
                    <div class="flex items-center gap-2 mb-2">
                        <i class="fas ${statusIcon} ${statusColor}"></i>
                        <span class="${statusColor} text-sm font-semibold">${statusText}</span>
                    </div>
                    <h4 class="text-xl font-bold text-gray-800">${friday.formatted}</h4>
                    <p class="text-gray-500 text-sm mt-1">الأسبوع ${friday.weekNumber} من الدورة</p>
                </div>
            </div>
            
            <div class="mt-4 pt-4 border-t-2 border-gray-200">
                ${isBooked ? `
                    <div class="space-y-2">
                        <div class="flex items-center gap-2">
                            <i class="fas fa-user text-purple-600"></i>
                            <span class="font-semibold text-gray-800">${friday.booking.brother_name}</span>
                        </div>
                        ${friday.booking.notes ? `
                            <div class="text-sm text-gray-600 mt-2">
                                <i class="fas fa-sticky-note text-gray-400 ml-1"></i>
                                ${friday.booking.notes}
                            </div>
                        ` : ''}
                        ${isTransferred ? `
                            <div class="mt-2 p-2 bg-orange-100 rounded-lg text-sm">
                                <i class="fas fa-info-circle text-orange-600 ml-1"></i>
                                <span class="text-orange-800">تم التنازل عن هذا الحجز</span>
                            </div>
                        ` : ''}
                    </div>
                ` : `
                    <div class="text-sm text-gray-600">
                        <i class="fas fa-user-clock text-purple-600 ml-1"></i>
                        الدور المتوقع: <span class="font-semibold">${friday.expectedBrother ? friday.expectedBrother.name : 'غير محدد'}</span>
                    </div>
                `}
            </div>
        `;
        
        container.appendChild(card);
    });
}

// Format Date in Arabic
function formatArabicDate(date) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return new Intl.DateTimeFormat('ar-SA', options).format(date);
}

// Populate Brother Selects
function populateBrotherSelects() {
    const selects = ['brotherSelect', 'fromBrotherSelect', 'toBrotherSelect'];
    
    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        select.innerHTML = '<option value="">اختر الأخ...</option>';
        
        brothers.forEach(brother => {
            const option = document.createElement('option');
            option.value = brother.id;
            option.textContent = brother.name;
            option.dataset.name = brother.name;
            option.dataset.turn = brother.turn_order;
            select.appendChild(option);
        });
    });
    
    // Populate Friday dates for booking
    populateFridayDates();
}

// Populate Friday Dates
function populateFridayDates() {
    const select = document.getElementById('fridaySelect');
    select.innerHTML = '<option value="">اختر التاريخ...</option>';
    
    nextFridays.forEach(friday => {
        const option = document.createElement('option');
        option.value = friday.date.toISOString();
        option.textContent = friday.formatted;
        option.dataset.weekNumber = friday.weekNumber;
        
        if (friday.booking) {
            option.disabled = true;
            option.textContent += ' (محجوز)';
        }
        
        select.appendChild(option);
    });
}

// Handle Booking Submit
async function handleBookingSubmit(e) {
    e.preventDefault();
    
    const brotherSelect = document.getElementById('brotherSelect');
    const fridaySelect = document.getElementById('fridaySelect');
    const notes = document.getElementById('bookingNotes').value;
    
    const brotherId = brotherSelect.value;
    const brotherName = brotherSelect.options[brotherSelect.selectedIndex].dataset.name;
    const brotherTurn = parseInt(brotherSelect.options[brotherSelect.selectedIndex].dataset.turn);
    const bookingDate = fridaySelect.value;
    const weekNumber = parseInt(fridaySelect.options[fridaySelect.selectedIndex].dataset.weekNumber);
    
    // Validate: Check if brother already has a booking in the next 7 weeks
    const upcomingBookings = bookings.filter(b => {
        const bDate = new Date(b.booking_date);
        const now = new Date();
        const sevenWeeksLater = new Date(now.getTime() + (7 * 7 * 24 * 60 * 60 * 1000));
        return b.brother_id === brotherId && bDate > now && bDate < sevenWeeksLater && !b.is_transferred;
    });
    
    if (upcomingBookings.length > 0) {
        showNotification('لا يمكن الحجز! لديك حجز قائم خلال السبعة أسابيع القادمة', 'error');
        return;
    }
    
    // Warning if booking is not in brother's turn
    if (brotherTurn !== weekNumber) {
        const expectedBrother = brothers.find(b => b.turn_order === weekNumber);
        const confirm = window.confirm(
            `تنبيه: هذا الأسبوع (${weekNumber}) هو دور الأخ ${expectedBrother.name}\n` +
            `هل تريد المتابعة بالحجز للأخ ${brotherName}؟`
        );
        if (!confirm) return;
    }
    
    // Create booking
    try {
        const response = await fetch('tables/bookings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                brother_id: brotherId,
                brother_name: brotherName,
                booking_date: bookingDate,
                week_number: weekNumber,
                is_transferred: false,
                transfer_id: '',
                notes: notes
            })
        });
        
        if (response.ok) {
            showNotification('تم الحجز بنجاح!', 'success');
            closeBookingModal();
            await loadBookings();
            await loadNextFridays();
            updateStatistics();
        } else {
            showNotification('خطأ في إتمام الحجز', 'error');
        }
    } catch (error) {
        console.error('Booking error:', error);
        showNotification('خطأ في الاتصال بالخادم', 'error');
    }
}

// Load Brother's Bookings for Transfer
async function loadBrotherBookings() {
    const brotherId = document.getElementById('fromBrotherSelect').value;
    const select = document.getElementById('bookingToTransferSelect');
    
    select.innerHTML = '<option value="">اختر الحجز...</option>';
    
    if (!brotherId) return;
    
    // Get brother's future bookings that are not transferred
    const brotherBookings = bookings.filter(b => {
        const bookingDate = new Date(b.booking_date);
        const now = new Date();
        return b.brother_id === brotherId && bookingDate > now && !b.is_transferred;
    });
    
    if (brotherBookings.length === 0) {
        select.innerHTML = '<option value="">لا توجد حجوزات قادمة</option>';
        return;
    }
    
    brotherBookings.forEach(booking => {
        const option = document.createElement('option');
        option.value = booking.id;
        option.textContent = formatArabicDate(new Date(booking.booking_date));
        option.dataset.weekNumber = booking.week_number;
        select.appendChild(option);
    });
}

// Handle Transfer Submit
async function handleTransferSubmit(e) {
    e.preventDefault();
    
    const fromBrotherSelect = document.getElementById('fromBrotherSelect');
    const toBrotherSelect = document.getElementById('toBrotherSelect');
    const bookingSelect = document.getElementById('bookingToTransferSelect');
    const reason = document.getElementById('transferReason').value;
    
    const fromBrotherId = fromBrotherSelect.value;
    const fromBrotherName = fromBrotherSelect.options[fromBrotherSelect.selectedIndex].dataset.name;
    const toBrotherId = toBrotherSelect.value;
    const toBrotherName = toBrotherSelect.options[toBrotherSelect.selectedIndex].dataset.name;
    const bookingId = bookingSelect.value;
    
    if (fromBrotherId === toBrotherId) {
        showNotification('لا يمكن التنازل لنفس الأخ!', 'error');
        return;
    }
    
    // Confirm transfer
    const confirm = window.confirm(
        `هل أنت متأكد من التنازل عن الحجز؟\n` +
        `من: ${fromBrotherName}\n` +
        `إلى: ${toBrotherName}\n` +
        `السبب: ${reason}`
    );
    
    if (!confirm) return;
    
    try {
        // Create transfer record
        const transferResponse = await fetch('tables/transfers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                booking_id: bookingId,
                from_brother_id: fromBrotherId,
                from_brother_name: fromBrotherName,
                to_brother_id: toBrotherId,
                to_brother_name: toBrotherName,
                transfer_date: new Date().toISOString(),
                approved: true,
                reason: reason
            })
        });
        
        if (!transferResponse.ok) {
            showNotification('خطأ في إنشاء التنازل', 'error');
            return;
        }
        
        const transfer = await transferResponse.json();
        
        // Update booking
        const bookingResponse = await fetch(`tables/bookings/${bookingId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                brother_id: toBrotherId,
                brother_name: toBrotherName,
                is_transferred: true,
                transfer_id: transfer.id
            })
        });
        
        if (bookingResponse.ok) {
            showNotification('تم التنازل بنجاح!', 'success');
            closeTransferModal();
            await loadBookings();
            await loadTransfers();
            await loadNextFridays();
            updateStatistics();
        } else {
            showNotification('خطأ في تحديث الحجز', 'error');
        }
    } catch (error) {
        console.error('Transfer error:', error);
        showNotification('خطأ في الاتصال بالخادم', 'error');
    }
}

// Update Statistics
function updateStatistics() {
    const now = new Date();
    
    // Upcoming bookings
    const upcoming = bookings.filter(b => new Date(b.booking_date) > now);
    document.getElementById('upcomingCount').textContent = upcoming.length;
    
    // This month bookings
    const thisMonth = bookings.filter(b => {
        const bookingDate = new Date(b.booking_date);
        return bookingDate.getMonth() === now.getMonth() && bookingDate.getFullYear() === now.getFullYear();
    });
    document.getElementById('monthCount').textContent = thisMonth.length;
    
    // Transfers
    document.getElementById('transferCount').textContent = transfers.length;
}

// Generate Report
async function generateReport() {
    const monthInput = document.getElementById('reportMonth').value;
    if (!monthInput) {
        showNotification('الرجاء اختيار الشهر', 'error');
        return;
    }
    
    const [year, month] = monthInput.split('-');
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    
    const monthBookings = bookings.filter(b => {
        const bookingDate = new Date(b.booking_date);
        return bookingDate >= startDate && bookingDate <= endDate;
    });
    
    const monthTransfers = transfers.filter(t => {
        const transferDate = new Date(t.transfer_date);
        return transferDate >= startDate && transferDate <= endDate;
    });
    
    const reportContent = document.getElementById('reportContent');
    
    if (monthBookings.length === 0 && monthTransfers.length === 0) {
        reportContent.innerHTML = `
            <div class="text-center py-12">
                <i class="fas fa-inbox text-6xl text-gray-300 mb-4"></i>
                <p class="text-gray-500 text-lg">لا توجد حجوزات أو تنازلات في هذا الشهر</p>
            </div>
        `;
        return;
    }
    
    reportContent.innerHTML = `
        <!-- Summary -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div class="bg-blue-50 rounded-lg p-4 text-center">
                <div class="text-3xl font-bold text-blue-600">${monthBookings.length}</div>
                <div class="text-gray-600 text-sm">إجمالي الحجوزات</div>
            </div>
            <div class="bg-orange-50 rounded-lg p-4 text-center">
                <div class="text-3xl font-bold text-orange-600">${monthTransfers.length}</div>
                <div class="text-gray-600 text-sm">التنازلات</div>
            </div>
            <div class="bg-green-50 rounded-lg p-4 text-center">
                <div class="text-3xl font-bold text-green-600">${monthBookings.filter(b => !b.is_transferred).length}</div>
                <div class="text-gray-600 text-sm">حجوزات أصلية</div>
            </div>
        </div>
        
        <!-- Bookings Table -->
        <div class="bg-white rounded-lg border-2 border-gray-200 overflow-hidden">
            <div class="bg-gradient-to-r from-purple-600 to-blue-600 text-white px-6 py-4">
                <h4 class="font-bold text-lg">
                    <i class="fas fa-calendar-check ml-2"></i>
                    الحجوزات
                </h4>
            </div>
            <div class="overflow-x-auto">
                <table class="w-full">
                    <thead class="bg-gray-50">
                        <tr>
                            <th class="px-6 py-3 text-right text-sm font-semibold text-gray-700">التاريخ</th>
                            <th class="px-6 py-3 text-right text-sm font-semibold text-gray-700">الأسبوع</th>
                            <th class="px-6 py-3 text-right text-sm font-semibold text-gray-700">الأخ</th>
                            <th class="px-6 py-3 text-right text-sm font-semibold text-gray-700">الحالة</th>
                            <th class="px-6 py-3 text-right text-sm font-semibold text-gray-700">الملاحظات</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-200">
                        ${monthBookings.map(booking => `
                            <tr class="hover:bg-gray-50">
                                <td class="px-6 py-4 text-sm">${formatArabicDate(new Date(booking.booking_date))}</td>
                                <td class="px-6 py-4 text-sm">${booking.week_number}</td>
                                <td class="px-6 py-4 text-sm font-semibold">${booking.brother_name}</td>
                                <td class="px-6 py-4 text-sm">
                                    ${booking.is_transferred ? 
                                        '<span class="bg-orange-100 text-orange-700 px-3 py-1 rounded-full text-xs">متنازل عنه</span>' : 
                                        '<span class="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs">أصلي</span>'
                                    }
                                </td>
                                <td class="px-6 py-4 text-sm text-gray-600">${booking.notes || '-'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
        
        ${monthTransfers.length > 0 ? `
            <!-- Transfers Table -->
            <div class="bg-white rounded-lg border-2 border-gray-200 overflow-hidden mt-6">
                <div class="bg-gradient-to-r from-orange-500 to-pink-500 text-white px-6 py-4">
                    <h4 class="font-bold text-lg">
                        <i class="fas fa-exchange-alt ml-2"></i>
                        التنازلات
                    </h4>
                </div>
                <div class="overflow-x-auto">
                    <table class="w-full">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-6 py-3 text-right text-sm font-semibold text-gray-700">التاريخ</th>
                                <th class="px-6 py-3 text-right text-sm font-semibold text-gray-700">من</th>
                                <th class="px-6 py-3 text-right text-sm font-semibold text-gray-700">إلى</th>
                                <th class="px-6 py-3 text-right text-sm font-semibold text-gray-700">السبب</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-gray-200">
                            ${monthTransfers.map(transfer => `
                                <tr class="hover:bg-gray-50">
                                    <td class="px-6 py-4 text-sm">${formatArabicDate(new Date(transfer.transfer_date))}</td>
                                    <td class="px-6 py-4 text-sm font-semibold">${transfer.from_brother_name}</td>
                                    <td class="px-6 py-4 text-sm font-semibold">${transfer.to_brother_name}</td>
                                    <td class="px-6 py-4 text-sm text-gray-600">${transfer.reason}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        ` : ''}
    `;
}

// Show All Bookings
async function showAllBookings() {
    const modal = document.getElementById('allBookingsModal');
    const content = document.getElementById('allBookingsContent');
    
    if (!modal || !content) {
        console.error('Modal elements not found');
        return;
    }
    
    const now = new Date();
    const futureBookings = bookings.filter(b => new Date(b.booking_date) >= now).sort((a, b) => new Date(a.booking_date) - new Date(b.booking_date));
    const pastBookings = bookings.filter(b => new Date(b.booking_date) < now).sort((a, b) => new Date(b.booking_date) - new Date(a.booking_date));
    
    content.innerHTML = `
        <!-- Future Bookings -->
        <div class="mb-8">
            <h4 class="text-xl font-bold text-gray-800 mb-4">
                <i class="fas fa-calendar-plus text-green-600 ml-2"></i>
                الحجوزات القادمة (${futureBookings.length})
            </h4>
            ${futureBookings.length > 0 ? `
                <div class="space-y-3">
                    ${futureBookings.map(booking => `
                        <div class="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-lg p-4">
                            <div class="flex items-start justify-between">
                                <div class="flex-1">
                                    <div class="flex items-center gap-3 mb-2">
                                        <i class="fas fa-calendar-day text-green-600 text-lg"></i>
                                        <span class="font-bold text-lg text-gray-800">${formatArabicDate(new Date(booking.booking_date))}</span>
                                        ${booking.is_transferred ? '<span class="bg-orange-500 text-white px-2 py-1 rounded text-xs">متنازل عنه</span>' : ''}
                                    </div>
                                    <div class="flex items-center gap-2 text-gray-700">
                                        <i class="fas fa-user"></i>
                                        <span class="font-semibold">${booking.brother_name}</span>
                                        <span class="text-gray-400">•</span>
                                        <span class="text-sm">الأسبوع ${booking.week_number}</span>
                                    </div>
                                    ${booking.notes ? `
                                        <div class="mt-2 text-sm text-gray-600">
                                            <i class="fas fa-sticky-note text-gray-400 ml-1"></i>
                                            ${booking.notes}
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            ` : '<p class="text-gray-500 text-center py-8">لا توجد حجوزات قادمة</p>'}
        </div>
        
        <!-- Past Bookings -->
        <div>
            <h4 class="text-xl font-bold text-gray-800 mb-4">
                <i class="fas fa-history text-gray-600 ml-2"></i>
                الحجوزات السابقة (${pastBookings.length})
            </h4>
            ${pastBookings.length > 0 ? `
                <div class="space-y-3 max-h-96 overflow-y-auto">
                    ${pastBookings.map(booking => `
                        <div class="bg-gray-50 border-2 border-gray-200 rounded-lg p-4">
                            <div class="flex items-start justify-between">
                                <div class="flex-1">
                                    <div class="flex items-center gap-3 mb-2">
                                        <i class="fas fa-calendar-check text-gray-500 text-lg"></i>
                                        <span class="font-bold text-gray-700">${formatArabicDate(new Date(booking.booking_date))}</span>
                                        ${booking.is_transferred ? '<span class="bg-orange-400 text-white px-2 py-1 rounded text-xs">متنازل عنه</span>' : ''}
                                    </div>
                                    <div class="flex items-center gap-2 text-gray-600">
                                        <i class="fas fa-user"></i>
                                        <span class="font-semibold">${booking.brother_name}</span>
                                        <span class="text-gray-400">•</span>
                                        <span class="text-sm">الأسبوع ${booking.week_number}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            ` : '<p class="text-gray-500 text-center py-8">لا توجد حجوزات سابقة</p>'}
        </div>
    `;
    
    modal.style.display = 'flex';
    modal.classList.remove('hidden');
}

// Modal Functions
function showBookingModal() {
    const modal = document.getElementById('bookingModal');
    if (modal) {
        document.getElementById('bookingForm').reset();
        modal.style.display = 'flex';
        modal.classList.remove('hidden');
    }
}

function closeBookingModal() {
    const modal = document.getElementById('bookingModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.add('hidden');
    }
}

function showTransferModal() {
    const modal = document.getElementById('transferModal');
    if (modal) {
        document.getElementById('transferForm').reset();
        document.getElementById('bookingToTransferSelect').innerHTML = '<option value="">اختر الحجز...</option>';
        modal.style.display = 'flex';
        modal.classList.remove('hidden');
    }
}

function closeTransferModal() {
    const modal = document.getElementById('transferModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.add('hidden');
    }
}

function showReportsModal() {
    const modal = document.getElementById('reportsModal');
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.remove('hidden');
        generateReport();
    }
}

function closeReportsModal() {
    const modal = document.getElementById('reportsModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.add('hidden');
    }
}

function closeAllBookingsModal() {
    const modal = document.getElementById('allBookingsModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.add('hidden');
    }
}

// Notification Function
function showNotification(message, type = 'info') {
    const colors = {
        success: 'bg-green-500',
        error: 'bg-red-500',
        info: 'bg-blue-500'
    };
    
    const icons = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        info: 'fa-info-circle'
    };
    
    const notification = document.createElement('div');
    notification.className = `fixed top-4 left-1/2 transform -translate-x-1/2 ${colors[type]} text-white px-6 py-4 rounded-lg shadow-2xl z-50 flex items-center gap-3 success-animation`;
    notification.innerHTML = `
        <i class="fas ${icons[type]} text-xl"></i>
        <span class="font-semibold">${message}</span>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transform = 'translate(-50%, -100%)';
        notification.style.transition = 'all 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}
