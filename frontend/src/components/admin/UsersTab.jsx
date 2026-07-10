import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../utils/apiClient';
import { toast } from 'react-hot-toast';

const UsersTab = ({ handleAuthError, refreshStats, refreshTrigger }) => {
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [userTotal, setUserTotal] = useState(0);
  const [userTotalPages, setUserTotalPages] = useState(1);
  const [usersLoading, setUsersLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const res = await apiClient.get(`/api/admin/users?page=${userPage}&limit=10&search=${userSearch}`);
      setUsers(res.data.users);
      setUserTotal(res.data.total);
      setUserTotalPages(res.data.totalPages);
    } catch (err) {
      handleAuthError(err);
    }
    setUsersLoading(false);
  }, [userPage, userSearch, handleAuthError]);

  const handleDeleteUser = async (userId, username) => {
    if (!window.confirm(`Bạn có chắc muốn xóa user "${username}"? Hành động này không thể hoàn tác.`)) return;
    try {
      const res = await apiClient.delete(`/api/admin/users/${userId}`);
      toast.success(res.data.message);
      fetchUsers();
      if (refreshStats) refreshStats();
    } catch (err) {
      handleAuthError(err);
      toast.error('Lỗi xóa user');
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers, refreshTrigger]);

  return (
    <>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">Quản lý người dùng</h2>
          <p className="text-gray-600 text-sm mt-1">Tổng cộng {userTotal} tài khoản</p>
        </div>
        <div className="relative w-full sm:w-72 group">
          <input
            type="text"
            placeholder="Tìm kiếm user..."
            value={userSearch}
            onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }}
            className="w-full bg-[#1a1a1a] border border-gray-800 text-white pl-10 pr-4 py-2.5 rounded-lg text-sm outline-none focus:border-[#c11119] focus:ring-1 focus:ring-[#c11119] transition"
          />
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-[#c11119] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      <div className="bg-[#1a1a1a] border border-gray-800/50 rounded-xl overflow-hidden">
        {usersLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-14 skeleton-shimmer rounded-lg"></div>)}
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-16 text-gray-600">Không tìm thấy user nào</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-left text-gray-500 text-xs font-medium uppercase tracking-wider px-4 md:px-6 py-3">User</th>
                  <th className="text-left text-gray-500 text-xs font-medium uppercase tracking-wider px-4 md:px-6 py-3 hidden md:table-cell">Username</th>
                  <th className="text-left text-gray-500 text-xs font-medium uppercase tracking-wider px-4 md:px-6 py-3 hidden lg:table-cell">Ngày tạo</th>
                  <th className="text-right text-gray-500 text-xs font-medium uppercase tracking-wider px-4 md:px-6 py-3">Hành động</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id} className="border-b border-gray-800/50 hover:bg-[#222] transition">
                    <td className="px-4 md:px-6 py-4">
                      <div className="flex items-center gap-3">
                        <img src={u.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`} alt="" className="w-9 h-9 rounded-full bg-gray-700 flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-white text-sm font-medium truncate max-w-[120px] sm:max-w-[200px] md:max-w-none">{u.displayName || u.username}</p>
                          <p className="text-gray-600 text-xs md:hidden truncate max-w-[120px] sm:max-w-[200px]">@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 md:px-6 py-4 text-gray-400 text-sm hidden md:table-cell">@{u.username}</td>
                    <td className="px-4 md:px-6 py-4 text-gray-500 text-sm hidden lg:table-cell">
                      {new Date(u.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="px-4 md:px-6 py-4 text-right">
                      <button
                        onClick={() => handleDeleteUser(u._id, u.username)}
                        className="text-red-500 hover:text-red-400 text-xs font-medium bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 rounded transition"
                      >
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {userTotalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-800">
            <span className="text-gray-600 text-sm">Trang {userPage} / {userTotalPages}</span>
            <div className="flex gap-2">
              <button disabled={userPage <= 1} onClick={() => setUserPage(p => p - 1)} className="text-gray-400 hover:text-white disabled:opacity-30 text-sm px-3 py-1 rounded bg-[#333] transition">← Trước</button>
              <button disabled={userPage >= userTotalPages} onClick={() => setUserPage(p => p + 1)} className="text-gray-400 hover:text-white disabled:opacity-30 text-sm px-3 py-1 rounded bg-[#333] transition">Sau →</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default UsersTab;
