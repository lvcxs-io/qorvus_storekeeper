import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from './api';
import {
  Employee,
  EmployeeCreatePayload,
  EmployeeUpdatePayload,
  PageResponse,
} from './auth.models';

@Injectable({ providedIn: 'root' })
export class EmployeeService {
  constructor(private readonly http: HttpClient) {}

  listEmployees(page = 1, size = 10): Observable<PageResponse<Employee>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<Employee>>(`${API_BASE_URL}/usuarios/`, { params });
  }

  getEmployee(employeeId: number): Observable<Employee> {
    return this.http.get<Employee>(`${API_BASE_URL}/usuarios/${employeeId}`);
  }

  createEmployee(payload: EmployeeCreatePayload): Observable<Employee> {
    return this.http.post<Employee>(`${API_BASE_URL}/usuarios/`, payload);
  }

  updateEmployee(employeeId: number, payload: EmployeeUpdatePayload): Observable<Employee> {
    return this.http.put<Employee>(`${API_BASE_URL}/usuarios/${employeeId}`, payload);
  }

  setActive(employeeId: number, statusAtivo: boolean): Observable<Employee> {
    return this.http.put<Employee>(`${API_BASE_URL}/usuarios/${employeeId}`, {
      status_ativo: statusAtivo,
    });
  }

  deactivateEmployee(employeeId: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE_URL}/usuarios/${employeeId}`);
  }
}
