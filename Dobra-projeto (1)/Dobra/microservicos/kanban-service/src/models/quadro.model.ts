import type { DataSource, Repository } from 'typeorm';
import { QuadroEntity, type QuadroRegistro } from '../entities/quadro.entity.js';

export type Quadro = Pick<QuadroRegistro, 'id' | 'nome'>;

export class QuadroModel {
  private readonly quadros: Repository<QuadroRegistro>;

  constructor(db: DataSource) {
    this.quadros = db.getRepository(QuadroEntity);
  }

  listar(donoId: string): Promise<Quadro[]> {
    return this.quadros.find({
      where: { dono_id: donoId }, select: { id: true, nome: true },
      order: { criado_em: 'ASC', id: 'ASC' }
    });
  }

  async criar(donoId: string, nome: string): Promise<Quadro> {
    const quadro = await this.quadros.save(this.quadros.create({ dono_id: donoId, nome }));
    return { id: quadro.id, nome: quadro.nome };
  }

  buscar(donoId: string, id: number): Promise<Quadro | null> {
    return this.quadros.findOne({ where: { dono_id: donoId, id }, select: { id: true, nome: true } });
  }

  async renomear(donoId: string, id: number, nome: string): Promise<Quadro | undefined> {
    const resultado = await this.quadros.update({ dono_id: donoId, id }, { nome });
    if (resultado.affected) return { id, nome };
  }

  async excluir(donoId: string, id: number): Promise<{ id: number } | undefined> {
    const resultado = await this.quadros.delete({ dono_id: donoId, id });
    if (resultado.affected) return { id };
  }
}
