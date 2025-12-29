// Конфігурація WayForPay
const WAYFORPAY_CONFIG = {
    merchantAccount: 'YOUR_MERCHANT_ACCOUNT', // Замініть на ваш merchant account
    merchantSecretKey: 'YOUR_SECRET_KEY', // Замініть на ваш secret key
    merchantDomainName: window.location.hostname,
    returnUrl: window.location.origin + '/success.html',
    serviceUrl: 'https://your-app-script-url.apps.googleusercontent.com/wayforpay-callback' // URL вашого Google Apps Script
};

// Посилання на курси
const COURSE_LINKS = {
    basic: 'https://your-course-platform.com/basic-course', // Замініть на реальне посилання
    premium: 'https://your-course-platform.com/premium-course' // Замініть на реальне посилання
};

// Поточний вибраний курс
let currentCourse = null;

// Відкриття модального вікна оплати
function openPaymentModal(courseType, courseName, coursePrice) {
    currentCourse = {
        type: courseType,
        name: courseName,
        price: coursePrice
    };
    
    document.getElementById('courseTitle').textContent = courseName;
    document.getElementById('coursePrice').textContent = coursePrice + ' грн';
    document.getElementById('paymentModal').classList.add('active');
    document.body.style.overflow = 'hidden';
    
    // Фокус на поле email
    setTimeout(() => {
        document.getElementById('email').focus();
    }, 300);
}

// Закриття модального вікна оплати
function closePaymentModal() {
    document.getElementById('paymentModal').classList.remove('active');
    document.body.style.overflow = '';
    document.getElementById('paymentForm').reset();
    currentCourse = null;
}

// Обробка відправки форми оплати
async function handlePaymentSubmit(event) {
    event.preventDefault();
    
    const email = document.getElementById('email').value.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    if (!emailRegex.test(email)) {
        showError('Будь ласка, введіть коректний email адрес');
        return;
    }
    
    if (!currentCourse) {
        showError('Помилка: курс не вибрано');
        return;
    }
    
    // Показуємо індикатор завантаження
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Обробка...';
    
    try {
        // Створюємо унікальний orderReference
        const orderReference = 'ORDER_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        
        // Підготовка даних для WayForPay
        const orderDate = Math.floor(Date.now() / 1000);
        const amount = currentCourse.price;
        
        // Створюємо підпис для WayForPay
        const merchantSignature = createWayForPaySignature({
            merchantAccount: WAYFORPAY_CONFIG.merchantAccount,
            merchantDomainName: WAYFORPAY_CONFIG.merchantDomainName,
            orderReference: orderReference,
            orderDate: orderDate,
            amount: amount,
            currency: 'UAH',
            productName: currentCourse.name,
            productCount: 1,
            productPrice: amount
        });
        
        // Зберігаємо дані в localStorage для подальшої обробки
        localStorage.setItem('paymentData', JSON.stringify({
            email: email,
            courseType: currentCourse.type,
            courseName: currentCourse.name,
            orderReference: orderReference,
            amount: amount
        }));
        
        // Створюємо форму для WayForPay
        const wayForPayForm = document.createElement('form');
        wayForPayForm.method = 'POST';
        wayForPayForm.action = 'https://secure.wayforpay.com/pay';
        wayForPayForm.style.display = 'none';
        
        const fields = {
            merchantAccount: WAYFORPAY_CONFIG.merchantAccount,
            merchantDomainName: WAYFORPAY_CONFIG.merchantDomainName,
            orderReference: orderReference,
            orderDate: orderDate,
            amount: amount,
            currency: 'UAH',
            productName: currentCourse.name,
            productCount: 1,
            productPrice: amount,
            merchantSignature: merchantSignature,
            returnUrl: WAYFORPAY_CONFIG.returnUrl,
            serviceUrl: WAYFORPAY_CONFIG.serviceUrl,
            clientEmail: email,
            language: 'UA'
        };
        
        for (const [key, value] of Object.entries(fields)) {
            const input = document.createElement('input');
            input.type = 'hidden';
            input.name = key;
            input.value = value;
            wayForPayForm.appendChild(input);
        }
        
        document.body.appendChild(wayForPayForm);
        wayForPayForm.submit();
        
    } catch (error) {
        console.error('Помилка при обробці оплати:', error);
        showError('Сталася помилка. Спробуйте ще раз.');
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// Створення підпису для WayForPay
function createWayForPaySignature(data) {
    const signatureString = [
        data.merchantAccount,
        data.merchantDomainName,
        data.orderReference,
        data.orderDate,
        data.amount,
        data.currency,
        data.productName,
        data.productCount,
        data.productPrice
    ].join(';');
    
    // Використовуємо CryptoJS для створення HMAC-MD5 (WayForPay використовує MD5)
    if (typeof CryptoJS !== 'undefined' && CryptoJS.HmacMD5) {
        return CryptoJS.HmacMD5(signatureString, WAYFORPAY_CONFIG.merchantSecretKey).toString();
    } else {
        // Fallback - якщо CryptoJS не завантажено
        console.error('CryptoJS не завантажено. Будь ласка, перезавантажте сторінку.');
        throw new Error('CryptoJS library is required for payment processing');
    }
}

// Показ помилки
function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'payment-error';
    errorDiv.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${message}`;
    
    const form = document.getElementById('paymentForm');
    form.insertBefore(errorDiv, form.firstChild);
    
    setTimeout(() => {
        errorDiv.remove();
    }, 5000);
}

// Відкриття модального вікна успіху
function openSuccessModal(courseLink) {
    if (courseLink) {
        document.getElementById('courseLink').href = courseLink;
        document.getElementById('courseLinkContainer').style.display = 'block';
    }
    document.getElementById('successModal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

// Закриття модального вікна успіху
function closeSuccessModal() {
    document.getElementById('successModal').classList.remove('active');
    document.body.style.overflow = '';
}

// Обробка повернення з WayForPay
function handlePaymentReturn() {
    const urlParams = new URLSearchParams(window.location.search);
    const orderStatus = urlParams.get('orderStatus');
    const orderReference = urlParams.get('orderReference');
    
    if (orderStatus === 'approved') {
        // Отримуємо дані з localStorage
        const paymentData = JSON.parse(localStorage.getItem('paymentData') || '{}');
        
        if (paymentData.courseType) {
            const courseLink = COURSE_LINKS[paymentData.courseType];
            
            // Відправляємо дані на Google Apps Script для відправки email
            sendEmailViaAppsScript(paymentData.email, paymentData.courseName, courseLink);
            
            // Показуємо модальне вікно успіху
            openSuccessModal(courseLink);
            
            // Очищаємо localStorage
            localStorage.removeItem('paymentData');
        }
    }
}

// Відправка email через Google Apps Script
async function sendEmailViaAppsScript(email, courseName, courseLink) {
    const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec'; // Замініть на URL вашого Apps Script
    
    try {
        const response = await fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: email,
                courseName: courseName,
                courseLink: courseLink
            })
        });
        
        console.log('Email відправлено на:', email);
    } catch (error) {
        console.error('Помилка відправки email:', error);
    }
}

// Перевірка при завантаженні сторінки
window.addEventListener('DOMContentLoaded', () => {
    // Якщо це сторінка успіху, обробляємо повернення
    if (window.location.pathname.includes('success.html') || window.location.search.includes('orderStatus')) {
        handlePaymentReturn();
    }
});

// Закриття модальних вікон по ESC
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closePaymentModal();
        closeSuccessModal();
    }
});

