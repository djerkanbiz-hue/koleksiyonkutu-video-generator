// video-generator-service.js
// Koleksiyonkutu - Otomatik TikTok Video Üretici
// DALL-E görselinden 3 farklı versiyonda 40 saniyelik video oluşturur

const express = require('express');
const ffmpeg = require('fluent-ffmpeg');
const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');
const { createWriteStream } = require('fs');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const TEMP_DIR = '/tmp/videos';

// Temp klasörünü oluştur
async function ensureTempDir() {
  try {
    await fs.mkdir(TEMP_DIR, { recursive: true });
  } catch (error) {
    console.error('Temp dir oluşturulamadı:', error);
  }
}

// Görseli indir
async function downloadImage(imageUrl, outputPath) {
  const writer = createWriteStream(outputPath);
  const response = await axios({
    url: imageUrl,
    method: 'GET',
    responseType: 'stream'
  });
  
  response.data.pipe(writer);
  
  return new Promise((resolve, reject) => {
    writer.on('finish', resolve);
    writer.on('error', reject);
  });
}

// VERSİYON A: Klasik Zoom/Pan
function generateVersionA(inputImage, outputPath, texts) {
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(inputImage)
      .inputOptions([
        '-loop 1',
        '-t 40'  // 40 saniye
      ])
      .complexFilter([
        // 0-8sn: Zoom out
        '[0:v]scale=1300:-1,zoompan=z=\'min(zoom+0.0015,1.3)\':d=240:x=\'iw/2-(iw/zoom/2)\':y=\'ih/2-(ih/zoom/2)\':s=1080x1920:fps=30[v1]',
        // 8-16sn: Pan sağa
        '[v1]crop=1080:1920:\'if(gte(t,8),min((t-8)*30,iw-1080),0)\':0[v2]',
        // 16-24sn: Zoom in
        '[v2]scale=1300:-1,zoompan=z=\'if(gte(t,16),min(1+(t-16)*0.0125,1.3),1)\':d=240:x=\'iw/2-(iw/zoom/2)\':y=\'ih/2-(ih/zoom/2)\':s=1080x1920:fps=30[v3]',
        // 24-32sn: Pan sola
        '[v3]crop=1080:1920:\'if(gte(t,24),max(iw-1080-(t-24)*30,0),0)\':0[v4]',
        // 32-40sn: Fade efekti
        '[v4]fade=t=in:st=0:d=1,fade=t=out:st=39:d=1[v5]',
        
        // Metin overlay'leri
        `[v5]drawtext=fontfile=/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf:text='${texts.hook}':fontcolor=white:fontsize=72:borderw=3:bordercolor=black:x=(w-text_w)/2:y=200:enable='between(t,0,5)'[vfinal]`
      ])
      .outputOptions([
        '-map [vfinal]',
        '-c:v libx264',
        '-preset medium',
        '-crf 23',
        '-pix_fmt yuv420p',
        '-r 30'
      ])
      .output(outputPath)
      .on('end', () => resolve(outputPath))
      .on('error', (err) => reject(err))
      .run();
  });
}

// VERSİYON B: Ken Burns (Sinematik)
function generateVersionB(inputImage, outputPath, texts) {
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(inputImage)
      .inputOptions([
        '-loop 1',
        '-t 40'
      ])
      .complexFilter([
        // Ken Burns efekti (yavaş diagonal zoom + pan)
        '[0:v]scale=1500:-1,zoompan=z=\'min(1+0.001*t,1.4)\':d=1200:x=\'iw/2-(iw/zoom/2)+sin(t/10)*50\':y=\'ih/2-(ih/zoom/2)+cos(t/8)*50\':s=1080x1920:fps=30[v1]',
        
        // Vignette efekti (sinematik)
        '[v1]vignette=PI/4[v2]',
        
        // Fade in/out
        '[v2]fade=t=in:st=0:d=2,fade=t=out:st=38:d=2[v3]',
        
        // Hook metni (daha büyük, daha uzun)
        `[v3]drawtext=fontfile=/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf:text='${texts.hook}':fontcolor=white:fontsize=80:borderw=4:bordercolor=black:x=(w-text_w)/2:y=250:enable='between(t,0,6)'[v4]`,
        
        // CTA metni (son 5 saniye)
        `[v4]drawtext=fontfile=/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf:text='${texts.cta}':fontcolor=white:fontsize=64:borderw=3:bordercolor=black:x=(w-text_w)/2:y=1700:enable='between(t,35,40)'[vfinal]`
      ])
      .outputOptions([
        '-map [vfinal]',
        '-c:v libx264',
        '-preset medium',
        '-crf 23',
        '-pix_fmt yuv420p',
        '-r 30'
      ])
      .output(outputPath)
      .on('end', () => resolve(outputPath))
      .on('error', (err) => reject(err))
      .run();
  });
}

// VERSİYON C: Minimal Clean (Basit ama şık)
function generateVersionC(inputImage, outputPath, texts) {
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(inputImage)
      .inputOptions([
        '-loop 1',
        '-t 40'
      ])
      .complexFilter([
        // Minimal zoom (çok hafif)
        '[0:v]scale=1200:-1,zoompan=z=\'min(1+0.0005*t,1.15)\':d=1200:x=\'iw/2-(iw/zoom/2)\':y=\'ih/2-(ih/zoom/2)\':s=1080x1920:fps=30[v1]',
        
        // Smooth fade
        '[v1]fade=t=in:st=0:d=1.5,fade=t=out:st=38.5:d=1.5[v2]',
        
        // Hook (minimal, üstte)
        `[v2]drawtext=fontfile=/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf:text='${texts.hook}':fontcolor=white:fontsize=64:borderw=2:bordercolor=black:x=(w-text_w)/2:y=150:enable='between(t,0,5)'[v3]`,
        
        // Konsept açıklaması (orta)
        `[v3]drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='${texts.concept}':fontcolor=white:fontsize=48:borderw=2:bordercolor=black:x=(w-text_w)/2:y=(h-text_h)/2:enable='between(t,15,25)'[v4]`,
        
        // CTA (altta)
        `[v4]drawtext=fontfile=/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf:text='${texts.cta}':fontcolor=white:fontsize=56:borderw=2:bordercolor=black:x=(w-text_w)/2:y=1650:enable='between(t,35,40)'[vfinal]`
      ])
      .outputOptions([
        '-map [vfinal]',
        '-c:v libx264',
        '-preset medium',
        '-crf 23',
        '-pix_fmt yuv420p',
        '-r 30'
      ])
      .output(outputPath)
      .on('end', () => resolve(outputPath))
      .on('error', (err) => reject(err))
      .run();
  });
}

// Ana endpoint: 3 versiyon video üret
app.post('/generate-videos', async (req, res) => {
  try {
    const { imageUrl, texts } = req.body;
    
    if (!imageUrl || !texts) {
      return res.status(400).json({ 
        error: 'imageUrl ve texts gerekli',
        example: {
          imageUrl: 'https://dalle-image-url.png',
          texts: {
            hook: 'Bu nasıl kapanıyor biliyor musunuz? 🔒',
            concept: 'Kilitli tesbih dolabı',
            cta: 'Link bioda! 🛒'
          }
        }
      });
    }

    // Unique ID oluştur
    const timestamp = Date.now();
    const sessionId = `session_${timestamp}`;
    const sessionDir = path.join(TEMP_DIR, sessionId);
    await fs.mkdir(sessionDir, { recursive: true });

    // Görseli indir
    const imagePath = path.join(sessionDir, 'input.jpg');
    console.log('Görsel indiriliyor...');
    await downloadImage(imageUrl, imagePath);

    // Output paths
    const outputA = path.join(sessionDir, 'version_A.mp4');
    const outputB = path.join(sessionDir, 'version_B.mp4');
    const outputC = path.join(sessionDir, 'version_C.mp4');

    console.log('Video üretimi başlıyor...');

    // 3 versiyonu paralel üret
    const [videoA, videoB, videoC] = await Promise.all([
      generateVersionA(imagePath, outputA, texts),
      generateVersionB(imagePath, outputB, texts),
      generateVersionC(imagePath, outputC, texts)
    ]);

    console.log('Videolar hazır!');

    // Video bilgilerini döndür
    res.json({
      success: true,
      sessionId: sessionId,
      videos: {
        versionA: {
          path: `/download/${sessionId}/version_A.mp4`,
          description: 'Klasik Zoom/Pan - En güvenli seçenek',
          style: 'Dynamic'
        },
        versionB: {
          path: `/download/${sessionId}/version_B.mp4`,
          description: 'Ken Burns Sinematik - Premium görünüm',
          style: 'Cinematic'
        },
        versionC: {
          path: `/download/${sessionId}/version_C.mp4`,
          description: 'Minimal Clean - Modern ve şık',
          style: 'Minimal'
        }
      },
      message: '3 video versiyonu hazır! İstediğini seç ve indir.'
    });

  } catch (error) {
    console.error('Video üretim hatası:', error);
    res.status(500).json({ 
      error: 'Video üretilemedi',
      details: error.message 
    });
  }
});

// Video indirme endpoint
app.get('/download/:sessionId/:filename', async (req, res) => {
  try {
    const { sessionId, filename } = req.params;
    const filePath = path.join(TEMP_DIR, sessionId, filename);
    
    // Dosya var mı kontrol et
    await fs.access(filePath);
    
    res.download(filePath, filename);
  } catch (error) {
    res.status(404).json({ error: 'Video bulunamadı' });
  }
});

// Cleanup endpoint (eski dosyaları sil)
app.post('/cleanup', async (req, res) => {
  try {
    const sessions = await fs.readdir(TEMP_DIR);
    const now = Date.now();
    const oneHourAgo = now - (60 * 60 * 1000);
    
    let deletedCount = 0;
    
    for (const session of sessions) {
      const sessionPath = path.join(TEMP_DIR, session);
      const stats = await fs.stat(sessionPath);
      
      // 1 saatten eski sessionları sil
      if (stats.birthtimeMs < oneHourAgo) {
        await fs.rm(sessionPath, { recursive: true, force: true });
        deletedCount++;
      }
    }
    
    res.json({ 
      success: true, 
      message: `${deletedCount} eski session temizlendi` 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'Koleksiyonkutu Video Generator',
    ffmpeg: 'installed'
  });
});

// Sunucuyu başlat
async function start() {
  await ensureTempDir();
  app.listen(PORT, () => {
    console.log(`🎬 Video Generator çalışıyor: http://localhost:${PORT}`);
    console.log(`📁 Temp klasör: ${TEMP_DIR}`);
  });
}

start();
