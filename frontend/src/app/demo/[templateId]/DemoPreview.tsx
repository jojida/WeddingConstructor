'use client';
import { useEffect, useRef, useState } from 'react';
import TemplatePreview, { type InviteData } from '@/components/TemplatePreview';
import RingsLoader from '@/components/RingsLoader';
import { readPreviewNames, withPreviewNames } from '@/lib/preview-names';

/* Демо с именами, которые человек вписал в каталоге шаблонов: сервер отдаёт
   пример (его видят поисковики), а в браузере после загрузки подставляем свои
   имена — приглашение в iframe получает их тем же сообщением wc:data, что и
   живое превью в редакторе, без перезагрузки.

   Пока шаблон грузится, поверх него бежит загрузка «бесконечность → кольца»
   (components/RingsLoader.tsx, как в окне редактора). Кольца не доигрываем:
   как только iframe догрузился (load), загрузка тает за 0,3 с — и сразу видна
   заставка шаблона, которая стартует сама. */
const FADE_MS = 300;
/* Страховка: сайт не ответил или это не iframe — загрузка не должна остаться навсегда */
const GIVE_UP_MS = 10000;
/* Загрузка должна уйти в тот же миг, когда загрузился iframe шаблона, — а не когда
   оживёт React (на телефоне это ещё секунды, и заставка шаблона прошла бы под
   кольцами). Поэтому в HTML страницы лежит маленький скрипт: он выполняется при
   разборе страницы, прячет загрузку по событию load iframe (стили — те же, что у
   React-версии ниже). React потом лишь убирает блок из разметки. */
const HIDE_SCRIPT = `<script>(function(){var h=document.currentScript&&document.currentScript.parentNode;var o=h&&h.parentNode;var r=o&&o.parentNode;var f=r&&r.querySelector('iframe');if(!f)return;function go(){o.style.opacity='0';o.style.pointerEvents='none'}try{var d=f.contentDocument;if(d&&d.readyState==='complete'&&d.URL!=='about:blank'){go();return}}catch(e){go();return}f.addEventListener('load',go)})()</script>`;

export default function DemoPreview({ data, apiBase }: { data: InviteData; apiBase: string }) {
  const [shown, setShown] = useState(data);
  useEffect(() => { setShown(withPreviewNames(data, readPreviewNames())); }, [data]);

  const boxRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'on' | 'out' | 'off'>('on');
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let frame: HTMLIFrameElement | null = null;
    const done = () => setPhase(p => (p === 'on' ? 'out' : p));
    const scan = () => {
      const f = box.querySelector('iframe');
      if (!f || f === frame) return;
      frame = f;
      f.addEventListener('load', done);
      try {
        const doc = f.contentDocument;
        if (doc && doc.readyState === 'complete' && doc.URL !== 'about:blank') done();
      } catch { done(); }
    };
    const mo = new MutationObserver(scan);
    mo.observe(box, { childList: true, subtree: true });
    scan();
    const giveUp = setTimeout(done, GIVE_UP_MS);
    return () => { mo.disconnect(); clearTimeout(giveUp); frame?.removeEventListener('load', done); };
  }, []);
  useEffect(() => {
    if (phase !== 'out') return;
    const t = setTimeout(() => setPhase('off'), FADE_MS + 50);
    return () => clearTimeout(t);
  }, [phase]);

  return (
    <div ref={boxRef} style={{ position: 'relative' }}>
      <TemplatePreview data={shown} apiBase={apiBase} fullPage />
      {phase !== 'off' && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 5,
          opacity: phase === 'on' ? 1 : 0, transition: `opacity ${FADE_MS}ms ease`,
          pointerEvents: phase === 'on' ? 'auto' : 'none',
        }} suppressHydrationWarning>
          <RingsLoader ready={false} />
          <div hidden suppressHydrationWarning dangerouslySetInnerHTML={{ __html: HIDE_SCRIPT }} />
        </div>
      )}
    </div>
  );
}
