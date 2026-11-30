import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from './api';
import { ReportSummary } from './auth.models';

@Injectable({ providedIn: 'root' })
export class ReportService {
  constructor(private readonly http: HttpClient) {}

  getSummary(dataInicio: string, dataFim: string): Observable<ReportSummary> {
    const params = new HttpParams().set('data_inicio', dataInicio).set('data_fim', dataFim);
    return this.http.get<ReportSummary>(`${API_BASE_URL}/relatorios/resumo`, { params });
  }
}
