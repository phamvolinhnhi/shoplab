import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { User } from '../database/entities';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const qb = { addSelect: jest.fn(), where: jest.fn(), getOne: jest.fn() };
  const users = {
    existsBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
  const jwt = new JwtService({ secret: 'test' });
  const service = new AuthService(users as unknown as Repository<User>, jwt);

  beforeEach(() => {
    jest.resetAllMocks();
    users.create.mockImplementation((u) => u);
    users.createQueryBuilder.mockReturnValue(qb);
    qb.addSelect.mockReturnValue(qb);
    qb.where.mockReturnValue(qb);
  });

  it('rejects duplicate email on register', async () => {
    users.existsBy.mockResolvedValue(true);
    await expect(
      service.register({ email: 'a@b.c', name: 'A', password: 'secret1' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns a token on register', async () => {
    users.existsBy.mockResolvedValue(false);
    users.save.mockResolvedValue({ id: 2, email: 'a@b.c', role: 'USER' });
    const res = await service.register({ email: 'a@b.c', name: 'A', password: 'secret1' });
    expect(jwt.verify(res.accessToken).sub).toBe(2);
  });

  it('rejects unknown user on login', async () => {
    qb.getOne.mockResolvedValue(null);
    await expect(service.login({ email: 'x@y.z', password: 'nope' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
