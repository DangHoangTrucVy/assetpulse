import React, { useState, useEffect } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Modal } from './Modal';
import type { Asset } from '../../types';

interface Props {
  open: boolean;
  mode: 'APPROVE' | 'REJECT';
  ticketCode: string;
  ticketTitle: string;
  requireAssetSelection?: boolean;
  availableAssets?: Asset[];
  loading?: boolean;
  onClose: () => void;
  onConfirm: (payload: { asset_id?: string; reject_reason?: string }) => void;
}

export const TicketApprovalModal: React.FC<Props> = ({
  open,
  mode,
  ticketCode,
  ticketTitle,
  requireAssetSelection = false,
  availableAssets = [],
  loading = false,
  onClose,
  onConfirm,
}) => {
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (open) {
      setSelectedAssetId('');
      setRejectReason('');
    }
  }, [open, mode]);

  const isApprove = mode === 'APPROVE';
  const canSubmit = isApprove
    ? !requireAssetSelection || Boolean(selectedAssetId)
    : Boolean(rejectReason.trim());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    if (isApprove) {
      onConfirm({ asset_id: selectedAssetId || undefined });
    } else {
      onConfirm({ reject_reason: rejectReason.trim() });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isApprove ? `Phê duyệt ${ticketTitle}` : `Từ chối ${ticketTitle}`}
      subtitle={`Mã chứng từ: ${ticketCode}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {isApprove ? (
          <>
            {requireAssetSelection ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Chọn mã tài sản cụ thể để gán & khóa (đang sẵn sàng và tự do) <span className="text-rose-500">*</span>
                </label>
                {availableAssets.length === 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    Hiện không có tài sản nào đúng danh mục đang ở trạng thái <strong>Sẵn sàng & Tự do</strong>.
                  </div>
                ) : (
                  <select
                    value={selectedAssetId}
                    onChange={(e) => setSelectedAssetId(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="">-- Chọn tài sản sẵn sàng --</option>
                    {availableAssets.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.asset_code} — {a.name} {a.serial_number ? `(${a.serial_number})` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p>
                  Xác nhận phê duyệt chứng từ <span className="font-mono font-semibold">{ticketCode}</span>? Trạng thái tài sản và khóa giao dịch sẽ được cập nhật nguyên tử theo quy trình.
                </p>
              </div>
            )}
          </>
        ) : (
          <div>
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900 mb-3">
              <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <p>
                Khi từ chối chứng từ <span className="font-mono font-semibold">{ticketCode}</span>, tài sản bị khóa (nếu có) sẽ được tự động mở khóa về trạng thái <strong>Tự do</strong>.
              </p>
            </div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Lý do từ chối <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Nhập lý do từ chối cụ thể..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={!canSubmit || loading}
            className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
              isApprove ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {loading ? 'Đang xử lý...' : isApprove ? 'Xác nhận phê duyệt' : 'Xác nhận từ chối'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
