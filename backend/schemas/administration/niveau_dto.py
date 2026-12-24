from typing import List, Optional

from sqlmodel import Field, SQLModel

from schemas.administration.classe_dto import ClasseResponseDTO


class NiveauBase(SQLModel):
    code: str = Field(
        unique=True, max_length=10, description="Code unique du niveau", nullable=False)
    libelle: str = Field(
        max_length=60, description="Libelle du niveau", nullable=False)
    montant_inscription: float = Field(
        ge=0, description="Montant de l'inscription pour le niveau", nullable=False)


class NiveauCreateDTO(NiveauBase):
    pass


class NiveauUpdateDTO(SQLModel):
    code: Optional[str] = None
    libelle: Optional[str] = None
    montant_inscription: Optional[float] = Field(default=None, ge=0)


class NiveauResponseDTO(NiveauBase):
    id: int
    id_cycle: int
    id_serie: Optional[int] = None


class NiveauReadWithClasse(NiveauResponseDTO):
    classes: List[ClasseResponseDTO]
