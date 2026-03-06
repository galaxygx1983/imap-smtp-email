const Imap = require('imap');
const iconv = require('iconv-lite');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const IMAP_ID = {
  name: 'moltbot',
  version: '0.0.1',
  vendor: 'netease',
  'support-email': 'kefu@188.com'
};

async function testFetch() {
  const config = {
    user: process.env.IMAP_USER,
    password: process.env.IMAP_PASS,
    host: process.env.IMAP_HOST,
    port: parseInt(process.env.IMAP_PORT) || 993,
    tls: true,
    tlsOptions: {
      rejectUnauthorized: process.env.IMAP_REJECT_UNAUTHORIZED !== 'false',
    },
    connTimeout: 10000,
    authTimeout: 10000,
  };

  const imap = new Imap(config);

  imap.once('ready', () => {
    if (typeof imap.id === 'function') {
      imap.id(IMAP_ID, (err) => {
        if (err) console.warn('ID failed:', err.message);
        openBox();
      });
    } else {
      openBox();
    }
  });

  function openBox() {
    imap.openBox('INBOX', true, (err, box) => {
      if (err) {
        console.error('Open box error:', err);
        imap.end();
        return;
      }

      imap.search(['ALL'], (err, results) => {
        if (err || !results || results.length === 0) {
          console.log('No messages');
          imap.end();
          return;
        }

        // Get last message
        const uid = results[results.length - 1];
        const fetch = imap.fetch([uid], { bodies: '' });

        fetch.on('message', (msg, seqno) => {
          console.log('Message #' + seqno);

          msg.on('body', (stream, info) => {
            const chunks = [];
            stream.on('data', (chunk) => {
              chunks.push(chunk);
            });
            stream.once('end', () => {
              const buffer = Buffer.concat(chunks);

              // Save raw bytes for inspection
              console.log('\n=== Raw buffer (first 500 bytes) ===');
              console.log(buffer.slice(0, 500));

              console.log('\n=== As UTF-8 (first 500 chars) ===');
              console.log(buffer.toString('utf8').slice(0, 500));

              console.log('\n=== As GBK (first 500 chars) ===');
              try {
                console.log(iconv.decode(buffer, 'gbk').slice(0, 500));
              } catch (e) {
                console.log('GBK decode failed:', e.message);
              }

              console.log('\n=== Check for encoded-words ===');
              const str = buffer.toString('utf8');
              const encodedWords = str.match(/=\?[^?]+\?[BQ]\?[^?]+\?=/gi);
              if (encodedWords) {
                console.log('Found encoded-words:', encodedWords.slice(0, 5));
              } else {
                console.log('No encoded-words found');
              }
            });
          });

          msg.once('end', () => {
            imap.end();
          });
        });
      });
    });
  }

  imap.once('error', (err) => {
    console.error('IMAP error:', err);
  });

  imap.connect();
}

testFetch().catch(console.error);
