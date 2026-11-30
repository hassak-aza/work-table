export interface ParsedVideoUrl {
  provider: 'youtube' | 'rutube' | 'vk';
  embedUrl: string;
  title: string;
}

/**
 * Parses YouTube, Rutube, and VK Video links into safe embed iframe URLs.
 */
export function parseVideoEmbedUrl(
  rawUrl: string
): { result: ParsedVideoUrl | null; error: string | null } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { result: null, error: 'Введите ссылку на видео' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return { result: null, error: 'Некорректный формат ссылки' };
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  // 1. YouTube
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtu.be' ||
    host === 'youtube-nocookie.com'
  ) {
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/')[2] ?? '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2] ?? '';
    } else {
      videoId = parsed.searchParams.get('v') ?? '';
    }

    if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        result: {
          provider: 'youtube',
          embedUrl: `https://www.youtube.com/embed/${videoId}`,
          title: 'Видео YouTube',
        },
        error: null,
      };
    }
    return { result: null, error: 'Не удалось определить идентификатор видео YouTube' };
  }

  // 2. Rutube
  if (host === 'rutube.ru' || host === 'm.rutube.ru') {
    const embedMatch = parsed.pathname.match(/\/play\/embed\/([a-zA-Z0-9]+)/);
    const videoMatch = parsed.pathname.match(/\/video\/([a-zA-Z0-9]+)/);
    const shortsMatch = parsed.pathname.match(/\/shorts\/([a-zA-Z0-9]+)/);
    const id = embedMatch?.[1] ?? videoMatch?.[1] ?? shortsMatch?.[1];
    if (id) {
      return {
        result: {
          provider: 'rutube',
          embedUrl: `https://rutube.ru/play/embed/${id}`,
          title: 'Видео Rutube',
        },
        error: null,
      };
    }
    return { result: null, error: 'Не удалось определить идентификатор видео Rutube' };
  }

  // 3. VK Video (vk.com/video-123_456, vkvideo.ru/video-123_456, vk.com/video_ext.php?oid=...&id=...)
  if (
    host === 'vk.com' ||
    host === 'm.vk.com' ||
    host === 'vkvideo.ru' ||
    host === 'vk.ru'
  ) {
    if (parsed.pathname.includes('video_ext.php')) {
      const oid = parsed.searchParams.get('oid');
      const id = parsed.searchParams.get('id');
      if (oid && id && /^-?\d+$/.test(oid) && /^\d+$/.test(id)) {
        return {
          result: {
            provider: 'vk',
            embedUrl: `https://vk.com/video_ext.php?oid=${oid}&id=${id}&hd=2`,
            title: 'VK Видео',
          },
          error: null,
        };
      }
    }
    const vkMatch = parsed.pathname.match(/video(-?\d+)_(\d+)/);
    if (vkMatch) {
      return {
        result: {
          provider: 'vk',
          embedUrl: `https://vk.com/video_ext.php?oid=${vkMatch[1]}&id=${vkMatch[2]}&hd=2`,
          title: 'VK Видео',
        },
        error: null,
      };
    }
    return {
      result: null,
      error: 'Укажите прямую ссылку на ролик VK Видео (например, vk.com/video-12345_67890)',
    };
  }

  return {
    result: null,
    error: 'Поддерживаются ссылки YouTube, Rutube и VK Видео',
  };
}
