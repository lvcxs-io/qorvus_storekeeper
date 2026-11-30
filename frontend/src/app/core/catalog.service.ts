import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from './api';
import {
  Brand,
  CatalogFilters,
  CatalogItem,
  Category,
  ItemCreatePayload,
  ItemUpdatePayload,
  Movement,
  MovementPayload,
  MovementResponse,
  PageResponse,
  TeamActivity,
} from './auth.models';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  constructor(private readonly http: HttpClient) {}

  listItems(filters: CatalogFilters = {}): Observable<PageResponse<CatalogItem>> {
    let params = new HttpParams();

    if (filters.busca) {
      params = params.set('busca', filters.busca);
    }
    if (filters.categoriaId != null) {
      params = params.set('categoria_id', filters.categoriaId);
    }
    if (filters.precoMin != null) {
      params = params.set('preco_min', filters.precoMin);
    }
    if (filters.precoMax != null) {
      params = params.set('preco_max', filters.precoMax);
    }
    if (filters.estoqueBaixo === true) {
      params = params.set('estoque_baixo', true);
    }
    if (filters.page != null) {
      params = params.set('page', filters.page);
    }
    if (filters.size != null) {
      params = params.set('size', filters.size);
    }

    return this.http.get<PageResponse<CatalogItem>>(`${API_BASE_URL}/itens`, { params });
  }

  listCategories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${API_BASE_URL}/categorias`);
  }

  listBrands(): Observable<Brand[]> {
    return this.http.get<Brand[]>(`${API_BASE_URL}/marcas`);
  }

  createCategory(payload: { nome: string; descricao: string | null }): Observable<Category> {
    return this.http.post<Category>(`${API_BASE_URL}/categorias`, payload);
  }

  createBrand(payload: { nome: string; descricao: string | null }): Observable<Brand> {
    return this.http.post<Brand>(`${API_BASE_URL}/marcas`, payload);
  }

  getItem(itemId: number): Observable<CatalogItem> {
    return this.http.get<CatalogItem>(`${API_BASE_URL}/itens/${itemId}`);
  }

  createItem(payload: ItemCreatePayload): Observable<CatalogItem> {
    return this.http.post<CatalogItem>(`${API_BASE_URL}/itens`, payload);
  }

  updateItem(itemId: number, payload: ItemUpdatePayload): Observable<CatalogItem> {
    return this.http.put<CatalogItem>(`${API_BASE_URL}/itens/${itemId}`, payload);
  }

  deleteItem(itemId: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE_URL}/itens/${itemId}`);
  }

  createMovement(payload: MovementPayload): Observable<MovementResponse> {
    return this.http.post<MovementResponse>(`${API_BASE_URL}/movimentacoes`, payload);
  }

  listMovements(page = 1, size = 20): Observable<PageResponse<Movement>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<Movement>>(`${API_BASE_URL}/movimentacoes`, { params });
  }

  listTeamActivity(limit = 10): Observable<TeamActivity[]> {
    const params = new HttpParams().set('limite', limit);
    return this.http.get<TeamActivity[]>(`${API_BASE_URL}/notificacoes`, { params });
  }

  uploadImage(file: File): Observable<{ imagem_item: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ imagem_item: string }>(`${API_BASE_URL}/itens/imagem`, formData);
  }
}
