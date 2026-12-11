import React, { useRef, useState } from 'react';
import { Upload, Link2, Trash2, ImageIcon, Loader2 } from 'lucide-react';
import { assetApi } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { extractApiError, resolveImageUrl } from '../../utils/format';

interface Props {
  value: string;
  onChange: (nextUrl: string) => void;
}

export const AssetImageUploader: React.FC<Props> = ({ value, onChange }) => {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [mode, setMode] = useState<'file' | 'url'>('file');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Định dạng không hợp lệ', 'Vui lòng chọn tệp hình ảnh (JPG, PNG, WEBP, GIF).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ảnh quá lớn', 'Dung lượng ảnh tối đa là 5MB.');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
        reader.readAsDataURL(file);
      });

      const res = await assetApi.uploadImage(dataUrl);
      onChange(res.data.image_url);
      toast.success('Đã tải ảnh thiết bị lên');
    } catch (err) {
      toast.error('Tải ảnh thất bại', extractApiError(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const previewUrl = resolveImageUrl(value);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700">Hình ảnh thiết bị</label>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setMode('file')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors ${
              mode === 'file' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Upload className="w-3 h-3" />
            Tải ảnh từ máy
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors ${
              mode === 'url' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Link2 className="w-3 h-3" />
            Dán đường dẫn ảnh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-4 items-center">
        {/* Preview Box */}
        <div className="relative h-32 w-full sm:w-40 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center">
          {previewUrl ? (
            <>
              <img src={previewUrl} alt="Ảnh thiết bị" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange('')}
                title="Xóa ảnh"
                className="absolute top-1.5 right-1.5 rounded-lg bg-slate-900/70 p-1 text-white hover:bg-rose-600 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <div className="text-center text-slate-400 px-2">
              <ImageIcon className="w-7 h-7 mx-auto mb-1 opacity-60" />
              <p className="text-[11px]">Chưa có ảnh</p>
            </div>
          )}
        </div>

        {/* Upload / URL Controls */}
        {mode === 'file' ? (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="w-full rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors disabled:opacity-60"
            >
              {uploading ? (
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-600">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang tải ảnh lên máy chủ...
                </span>
              ) : (
                <>
                  <Upload className="w-5 h-5 text-indigo-600 mx-auto mb-1.5" />
                  <p className="text-xs font-semibold text-slate-700">Bấm để chọn ảnh thiết bị từ máy tính</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Hỗ trợ JPG, PNG, WEBP, GIF — tối đa 5MB</p>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <input
              type="url"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="https://example.com/macbook-pro.jpg"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-400">
              Dán đường dẫn ảnh trực tiếp (HTTPS) hoặc chuyển sang tab "Tải ảnh từ máy" để upload tệp.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
