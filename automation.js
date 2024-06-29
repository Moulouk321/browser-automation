const puppeteer = require('puppeteer');
const readlineSync = require('readline-sync');

function getUserInputs() {
  const productURL = readlineSync.question('Enter the product URL: ');
  const email = readlineSync.question('Enter your email: ');
  const firstName = readlineSync.question('Enter your first name: ');
  const lastName = readlineSync.question('Enter your last name: ');
  const size = readlineSync.question('Enter your shoe size: ');
  const address = {
    address1: readlineSync.question('Enter address: '),
    address2: readlineSync.question('Enter your apartment, suite, etc (optional): '),
    city: readlineSync.question('Enter city: '),
    state: readlineSync.question('Enter state abbreviation (e.g., IL for Illinois): '),
    postal: readlineSync.question('Enter postal code: '),
    phone: readlineSync.question('Enter phone number: ')
  };
  const cardDetails = {
    name: readlineSync.question('Enter name on card: '),
    number: readlineSync.question('Enter card number: '),
    expiry: readlineSync.question('Enter card expiry date (MM/YY): '),
    security_code: readlineSync.question('Enter card security code: ')
  };

  console.log('Inputs:', { productURL, email, firstName, lastName, size, address, cardDetails });

  return { productURL, email, firstName, lastName, size, address, cardDetails };
}

async function typeWithDelay(page, selector, text, retries = 3) {
  for (let i = 0; i < retries; i++) {
    const inputElement = await page.$(selector);
    if (inputElement) {
      await inputElement.click({ clickCount: 3 });
      await inputElement.type(text, { delay: 70 });
      return;
    }
    console.warn(`Retry ${i + 1}/${retries}: Element ${selector} not found.`);
    await page.waitForTimeout(1000);
  }
  throw new Error(`Element ${selector} not found after ${retries} retries`);
}

async function automatePurchase(productURL, email, firstName, lastName, size, address, cardDetails, browser) {
  const page = await browser.newPage();
  
	const dateTimeObject = new Date
  try {
    console.log(new Date().toTimeString() + 'Navigating to product URL...');
    await page.goto(productURL, { waitUntil: 'networkidle2', timeout: 240000 });

    console.log(new Date().toTimeString() + 'Selecting size...');
    await page.evaluate(async (size) => {
	  const sizeRadio = document.querySelector(`input.SizeSwatch__Radio[value="${size}"]`);
		if (sizeRadio) {
			sizeRadio.click()
		}
	}, size);


    console.log(new Date().toTimeString() + 'Adding to Cart...');
    await page.click('button.ProductForm__AddToCart');
    console.log(new Date().toTimeString() + 'Added to Cart!');

    console.log(new Date().toTimeString() + 'Navigating to Checkout page...');
    await page.goto('https://shopnicekicks.com/2192362/checkouts/a241d93327aa42e749c9ad86a83be64b', { waitUntil: 'networkidle2', timeout: 60000 });

    await page.waitForSelector('select#checkout_shipping_address_province', { visible: true });
    await page.waitForSelector('#checkout_shipping_address_address1');
    console.log(new Date().toTimeString() + 'Navigated to checkout page');
    console.log(new Date().toTimeString() + 'Filling Users Info...');

    const typeWithDelay = async (selector, text) => {
      const inputElement = await page.$(selector);
	  for (const char of text) {
		await inputElement.type(char, { delay: 70 }); 
	  }
    };

    await typeWithDelay('#checkout_email', email);
    await typeWithDelay('#checkout_shipping_address_first_name', firstName);
    await typeWithDelay('#checkout_shipping_address_last_name', lastName);
    await typeWithDelay('#checkout_shipping_address_address1', address.address1);
    await typeWithDelay('#checkout_shipping_address_address2', address.address2);
    await typeWithDelay('#checkout_shipping_address_city', address.city);
    await page.select('select#checkout_shipping_address_province', address.state);
    await typeWithDelay('#checkout_shipping_address_zip', address.postal);
    await typeWithDelay('#checkout_shipping_address_phone', address.phone);

    console.log(new Date().toTimeString() + 'Filled User Info.');

    await page.waitForSelector('button#continue_button', { visible: true });

    try {
		await page.waitForSelector('button#continue_button', { visible: true });
		console.log(new Date().toTimeString() + 'Selecting the shipping method...');
		await page.click('button#continue_button');
		await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 });
		console.log(new Date().toTimeString() + 'Clicked on continue button for shipping method.');
		console.log(new Date().toTimeString() + 'Navigated to the next page after shipping method.');
    } catch (error) {
      console.log('Error clicking the button: ' + error);
    }

    console.log(new Date().toTimeString() + 'Navigating to shipping page...');
    await page.click('button#continue_button');
    console.log(new Date().toTimeString() + 'Navigating to filling card details page...');

    console.log(new Date().toTimeString() + 'Filling card info...')
	
	const secondTypeWithDelay = async (selector, value, frame) => {
	   await frame.waitForSelector(selector)
		await frame.type(selector, value, { delay: 100 })
	}
	const getIframe = async (page, selector) => {
	  const elementHandle = await page.waitForSelector(selector);
	  const frame = await elementHandle.contentFrame();
	  return frame;
	}
	
	const Frame = await getIframe(page, 'iframe[title ="Field container for: Card number"]');
	const nameFrame = await getIframe(page, 'iframe[title="Field container for: Name on card"]');
	const expiryFrame = await getIframe(page, 'iframe[title="Field container for: Expiration date (MM / YY)"]');
	const cvvFrame = await getIframe(page, 'iframe[title="Field container for: Security code"]');
	
    await secondTypeWithDelay('input[name="number"]', cardDetails.number, Frame)
	await secondTypeWithDelay('input[name="name"]', cardDetails.name, nameFrame)
    await secondTypeWithDelay('input[name="expiry"]', cardDetails.expiry, expiryFrame)
    await secondTypeWithDelay('input[name="verification_value"]', cardDetails.security_code, cvvFrame)

    console.log(new Date().toTimeString() + 'Filled card info.');
    console.log(new Date().toTimeString() + 'Ordering....');
    await page.click('button#continue_button');
    await page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 });
    console.log(new Date().toTimeString() + 'Order submitted successfully!');
  } catch (error) {
    console.error('Error occurred:', error);
  } finally {
    await browser.close();
  }
}

(async () => {
  const { productURL, email, firstName, lastName, size, address, cardDetails } = getUserInputs();
  const browser = await puppeteer.launch({ headless: false, timeout: 90000 });
  try {
    await automatePurchase(productURL, email, firstName, lastName, size, address, cardDetails, browser);
  } catch (error) {
    console.error('Error occurred:', error);
  } finally {
    await browser.close();
  }
})();