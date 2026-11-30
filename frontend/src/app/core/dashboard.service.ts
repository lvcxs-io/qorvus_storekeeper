import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from './api';
import { Company, DashboardSummary } from './auth.models';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  constructor(private readonly http: HttpClient) {}

  getSummary(dias = 7): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${API_BASE_URL}/dashboard/resumo`, {
      params: { dias },
    });
  }

  getCompany(): Observable<Company> {
    return this.http.get<Company>(`${API_BASE_URL}/empresas/minha`);
  }

  updateCompany(payload: { foto_perfil: string | null }): Observable<Company> {
    return this.http.patch<Company>(`${API_BASE_URL}/empresas/minha`, payload);
  }

  uploadCompanyPhoto(file: File): Observable<{ foto_perfil: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ foto_perfil: string }>(
      `${API_BASE_URL}/empresas/minha/foto`,
      formData,
    );
  }
}
